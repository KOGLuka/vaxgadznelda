import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Film,
  FlipHorizontal,
  Music,
  Pause,
  Play,
  RotateCw,
  Scissors,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioBufferToWavBlob } from '../utils/fileConverter';

interface VideoEditorPanelProps {
  externalFile?: { file: File; nonce: number } | null;
  onSendFrameToPhotoEditor?: (file: File) => void;
}

export const VideoEditorPanel: React.FC<VideoEditorPanelProps> = ({
  externalFile,
  onSendFrameToPhotoEditor,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);

  // Trim & Playback
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [muted, setMuted] = useState(false);

  // Visual Filters & Transform
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [grayscale, setGrayscale] = useState(0);
  const [sepia, setSepia] = useState(0);
  const [rotateDeg, setRotateDeg] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [watermarkText, setWatermarkText] = useState('');
  const [watermarkPos, setWatermarkPos] = useState<'top' | 'bottom'>('bottom');

  // Export state
  const [rendering, setRendering] = useState(false);
  const [renderPct, setRenderPct] = useState(0);
  const [exportedUrl, setExportedUrl] = useState('');
  const [exportedName, setExportedName] = useState('');
  const [notice, setNotice] = useState('');

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  const loadVideoFile = (file: File) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (exportedUrl) URL.revokeObjectURL(exportedUrl);
    const url = URL.createObjectURL(file);
    setVideoFile(file);
    setVideoUrl(url);
    setExportedUrl('');
    setExportedName('');
    setTrimStart(0);
    setTrimEnd(0);
    setCurrentTime(0);
    setPlaying(false);
    setRotateDeg(0);
    setFlipH(false);
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setGrayscale(0);
    setSepia(0);
  };

  useEffect(() => {
    if (externalFile?.file) {
      loadVideoFile(externalFile.file);
    }
  }, [externalFile]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
    };
  }, [videoUrl, exportedUrl]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = playbackRate;
    v.muted = muted;
  }, [playbackRate, muted]);

  const filterCss = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) grayscale(${grayscale}%) sepia(${sepia}%)`;

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      if (v.currentTime < trimStart || v.currentTime >= trimEnd) {
        v.currentTime = trimStart;
      }
      v.play().catch(() => {});
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    setCurrentTime(v.currentTime);
    if (trimEnd > 0 && v.currentTime >= trimEnd && !v.paused) {
      v.pause();
      v.currentTime = trimStart;
      setPlaying(false);
    }
  };

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(1).padStart(4, '0');
    return `${m}:${s}`;
  };

  const renderFrameToCanvas = (
    v: HTMLVideoElement,
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D
  ) => {
    const vw = v.videoWidth || 1280;
    const vh = v.videoHeight || 720;
    const swapped = rotateDeg === 90 || rotateDeg === 270;
    const cw = swapped ? vh : vw;
    const ch = swapped ? vw : vh;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    ctx.save();
    ctx.clearRect(0, 0, cw, ch);
    ctx.filter = filterCss;
    ctx.translate(cw / 2, ch / 2);
    ctx.rotate((rotateDeg * Math.PI) / 180);
    if (flipH) ctx.scale(-1, 1);
    ctx.drawImage(v, -vw / 2, -vh / 2, vw, vh);
    ctx.restore();

    if (watermarkText.trim()) {
      ctx.save();
      const fontSize = Math.max(22, Math.round(cw / 28));
      ctx.font = `700 ${fontSize}px "Noto Sans Georgian", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      const y = watermarkPos === 'top' ? fontSize + 24 : ch - 28;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(watermarkText.trim(), cw / 2 + 2, y + 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(watermarkText.trim(), cw / 2, y);
      ctx.restore();
    }
  };

  const handleCaptureFrame = async () => {
    const v = videoRef.current;
    if (!v || !videoFile) return;
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d')!;
    renderFrameToCanvas(v, c, ctx);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (!blob) return;
    const base = videoFile.name.replace(/\.[^/.]+$/, '');
    const frameFile = new File([blob], `${base}_frame_${Math.round(currentTime)}s.png`, {
      type: 'image/png',
    });
    if (onSendFrameToPhotoEditor) {
      onSendFrameToPhotoEditor(frameFile);
    } else {
      const url = URL.createObjectURL(frameFile);
      const a = document.createElement('a');
      a.href = url;
      a.download = frameFile.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  const handleExtractAudioWav = async () => {
    if (!videoFile) return;
    setRendering(true);
    setRenderPct(20);
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      try {
        const decoded = await ctx.decodeAudioData(await videoFile.arrayBuffer());
        setRenderPct(75);
        const wav = audioBufferToWavBlob(decoded);
        const url = URL.createObjectURL(wav);
        const base = videoFile.name.replace(/\.[^/.]+$/, '');
        const a = document.createElement('a');
        a.href = url;
        a.download = `${base}.wav`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showNotice('აუდიო ბილიკი (WAV) ჩამოიტვირთა');
      } finally {
        await ctx.close().catch(() => {});
      }
    } catch {
      showNotice('ამ ვიდეოდან აუდიოს ამოღება ვერ მოხერხდა.');
    } finally {
      setRendering(false);
      setRenderPct(0);
    }
  };

  const handleExportVideo = async () => {
    if (!videoFile || !videoUrl || rendering) return;
    setRendering(true);
    setRenderPct(0);

    const hiddenVideo = document.createElement('video');
    hiddenVideo.src = videoUrl;
    hiddenVideo.playsInline = true;
    hiddenVideo.muted = muted;
    hiddenVideo.playbackRate = playbackRate;

    let audioCtx: AudioContext | null = null;

    try {
      await new Promise<void>((resolve, reject) => {
        hiddenVideo.onloadedmetadata = () => resolve();
        hiddenVideo.onerror = () => reject(new Error('ვიდეო ვერ ჩაიტვირთა.'));
      });

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      hiddenVideo.currentTime = trimStart;
      await new Promise<void>((resolve) => {
        hiddenVideo.onseeked = () => resolve();
      });
      renderFrameToCanvas(hiddenVideo, canvas, ctx);

      const videoStream = canvas.captureStream(30);
      const combinedStream = new MediaStream(videoStream.getVideoTracks());

      if (!muted) {
        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtx = new AudioCtx();
          const source = audioCtx.createMediaElementSource(hiddenVideo);
          const dest = audioCtx.createMediaStreamDestination();
          source.connect(dest);
          dest.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
        } catch {
          // Proceed video-only if audio capture is unavailable
        }
      }

      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : 'video/mp4';

      const recorder = new MediaRecorder(combinedStream, { mimeType: mime });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const stoppedPromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
      });

      const targetSpan = Math.max(0.2, trimEnd - trimStart);
      recorder.start(200);
      await hiddenVideo.play();

      await new Promise<void>((resolve) => {
        const tick = () => {
          renderFrameToCanvas(hiddenVideo, canvas, ctx);
          const pct = Math.min(98, Math.round(((hiddenVideo.currentTime - trimStart) / targetSpan) * 100));
          setRenderPct(Math.max(1, pct));
          if (hiddenVideo.currentTime >= trimEnd || hiddenVideo.ended || hiddenVideo.paused) {
            hiddenVideo.pause();
            if (recorder.state !== 'inactive') recorder.stop();
            resolve();
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      const blob = await stoppedPromise;
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
      const outUrl = URL.createObjectURL(blob);
      const base = videoFile.name.replace(/\.[^/.]+$/, '');
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      setExportedUrl(outUrl);
      setExportedName(`${base}_edited.${ext}`);
      setRenderPct(100);
      showNotice('დამონტაჟებული ვიდეო მზადაა!');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'ექსპორტი ვერ მოხერხდა.');
    } finally {
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
      setRendering(false);
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadVideoFile(f);
          e.target.value = '';
        }}
      />

      {!videoFile ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f && f.type.startsWith('video/')) loadVideoFile(f);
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
            <Film size={26} />
          </div>
          <div className="text-base font-extrabold">ვიდეო ედიტორი</div>
          <div className="text-xs max-w-[460px] mx-auto" style={{ color: 'var(--muted)' }}>
            ჩატვირთე MP4, WebM ან MOV ვიდეო მოსაჭრელად (Trim), სიჩქარის შესაცვლელად, ფილტრებისა
            და ტექსტური წარწერის დასადებად, ან კადრის სურათად გადასაღებად.
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="ep-btn primary inline-flex items-center gap-2"
          >
            <Upload size={16} />
            <span>ვიდეოს არჩევა</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4 items-start">
          {/* Left: Video Player + Timeline */}
          <div className="space-y-3 min-w-0">
            <div
              className="relative rounded-2xl overflow-hidden flex items-center justify-center bg-black min-h-[260px] max-h-[55dvh]"
              style={{ border: '1px solid var(--border)' }}
            >
              <video
                ref={videoRef}
                src={videoUrl}
                onLoadedMetadata={() => {
                  const v = videoRef.current;
                  if (!v) return;
                  const d = Number.isFinite(v.duration) ? v.duration : 0;
                  setDuration(d);
                  setTrimStart(0);
                  setTrimEnd(d);
                }}
                onTimeUpdate={handleTimeUpdate}
                onEnded={() => setPlaying(false)}
                className="max-w-full max-h-[54dvh] transition-transform"
                style={{
                  filter: filterCss,
                  transform: `rotate(${rotateDeg}deg) scaleX(${flipH ? -1 : 1})`,
                }}
              />
              {watermarkText.trim() && (
                <div
                  className={`absolute left-0 right-0 text-center px-4 pointer-events-none font-bold text-base sm:text-lg text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] ${
                    watermarkPos === 'top' ? 'top-3' : 'bottom-3'
                  }`}
                >
                  {watermarkText}
                </div>
              )}
            </div>

            {/* Playback & Trim Timeline */}
            <div
              className="rounded-xl p-3 space-y-3"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="ep-btn primary !py-1.5 !px-3 text-xs min-h-[36px] inline-flex items-center gap-1.5"
                  >
                    {playing ? <Pause size={14} /> : <Play size={14} />}
                    <span>{playing ? 'პაუზა' : 'დაკვრა'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center gap-1"
                  >
                    {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    <span>{muted ? 'უხმო' : 'ხმა'}</span>
                  </button>
                  <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={handleCaptureFrame}
                    className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center gap-1.5"
                  >
                    <Camera size={14} />
                    <span>კადრი → ფოტო ედიტორი</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center gap-1"
                  >
                    <Upload size={14} />
                    <span>სხვა ვიდეო</span>
                  </button>
                </div>
              </div>

              {/* Scrubber */}
              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.05}
                value={currentTime}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCurrentTime(val);
                  if (videoRef.current) videoRef.current.currentTime = val;
                }}
                className="w-full"
              />

              {/* Trim Start & End */}
              <div
                className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
                style={{ borderTop: '1px solid var(--border)' }}
              >
                <label className="block tabular-nums">
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold flex items-center gap-1">
                      <Scissors size={12} /> დასაწყისი (Trim Start)
                    </span>
                    <span className="font-bold">{formatTime(trimStart)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, trimEnd - 0.2)}
                    step={0.1}
                    value={trimStart}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTrimStart(v);
                      if (videoRef.current) videoRef.current.currentTime = v;
                    }}
                    className="w-full"
                  />
                </label>

                <label className="block tabular-nums">
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold flex items-center gap-1">
                      <Scissors size={12} /> დასასრული (Trim End)
                    </span>
                    <span className="font-bold">{formatTime(trimEnd)}</span>
                  </div>
                  <input
                    type="range"
                    min={Math.min(duration, trimStart + 0.2)}
                    max={duration || 1}
                    step={0.1}
                    value={trimEnd}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTrimEnd(v);
                      if (videoRef.current) videoRef.current.currentTime = v;
                    }}
                    className="w-full"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Right: Effects, Speed, Watermark & Export */}
          <div className="space-y-3">
            {/* Speed & Transform */}
            <div
              className="rounded-xl p-3 space-y-2.5"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-bold">სიჩქარე და ტრანსფორმაცია</div>
              <div className="flex flex-wrap gap-1">
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setPlaybackRate(sp)}
                    className={`ep-btn !py-1 !px-2 text-xs tabular-nums ${
                      playbackRate === sp ? 'active' : ''
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setRotateDeg((d) => (((d + 90) % 360) as 0 | 90 | 180 | 270))}
                  className="ep-btn !py-1.5 text-xs flex items-center justify-center gap-1.5"
                >
                  <RotateCw size={14} />
                  <span>მობრუნება ({rotateDeg}°)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipH((v) => !v)}
                  className={`ep-btn !py-1.5 text-xs flex items-center justify-center gap-1.5 ${
                    flipH ? 'active' : ''
                  }`}
                >
                  <FlipHorizontal size={14} />
                  <span>შებრუნება</span>
                </button>
              </div>
            </div>

            {/* Filters & Watermark */}
            <div
              className="rounded-xl p-3 space-y-2.5"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-bold">ფილტრები და ტექსტი</div>
              <div className="space-y-1.5 text-[11px] tabular-nums">
                <label className="block">
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--muted)' }}>სიკაშკაშე</span>
                    <span>{brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={170}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--muted)' }}>კონტრასტი</span>
                    <span>{contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={170}
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--muted)' }}>გაჯერება</span>
                    <span>{saturation}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={saturation}
                    onChange={(e) => setSaturation(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
                <div className="flex gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setGrayscale((g) => (g > 0 ? 0 : 100))}
                    className={`ep-btn !py-1 !px-2.5 text-xs flex-1 ${grayscale > 0 ? 'active' : ''}`}
                  >
                    შავ-თეთრი
                  </button>
                  <button
                    type="button"
                    onClick={() => setSepia((s) => (s > 0 ? 0 : 80))}
                    className={`ep-btn !py-1 !px-2.5 text-xs flex-1 ${sepia > 0 ? 'active' : ''}`}
                  >
                    სეპია
                  </button>
                </div>
              </div>

              <div className="pt-2 space-y-1.5" style={{ borderTop: '1px solid var(--border)' }}>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  placeholder="წარწერა ვიდეოზე (არასავალდებულო)..."
                  className="ep-input w-full !py-1.5 text-xs"
                />
                {watermarkText.trim() && (
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => setWatermarkPos('top')}
                      className={`ep-btn !py-1 text-xs ${watermarkPos === 'top' ? 'active' : ''}`}
                    >
                      ზემოთ
                    </button>
                    <button
                      type="button"
                      onClick={() => setWatermarkPos('bottom')}
                      className={`ep-btn !py-1 text-xs ${watermarkPos === 'bottom' ? 'active' : ''}`}
                    >
                      ქვემოთ
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Export Actions */}
            <div
              className="rounded-xl p-3 space-y-2"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <button
                type="button"
                disabled={rendering}
                onClick={handleExportVideo}
                className="ep-btn primary w-full min-h-[42px] flex items-center justify-center gap-2 font-bold disabled:opacity-50"
              >
                <Download size={15} />
                <span>
                  {rendering
                    ? `მონტაჟდება… ${renderPct}%`
                    : `ექსპორტი (${formatTime(Math.max(0, trimEnd - trimStart))})`}
                </span>
              </button>

              {rendering && (
                <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--card)' }}>
                  <div
                    className="h-full transition-all duration-150"
                    style={{ width: `${renderPct}%`, background: 'var(--subj-accent)' }}
                  />
                </div>
              )}

              <button
                type="button"
                disabled={rendering}
                onClick={handleExtractAudioWav}
                className="ep-btn w-full min-h-[36px] text-xs flex items-center justify-center gap-1.5"
              >
                <Music size={14} />
                <span>აუდიოს ამოღება (WAV)</span>
              </button>

              {exportedUrl && (
                <a
                  href={exportedUrl}
                  download={exportedName}
                  className="ep-btn w-full min-h-[38px] text-xs font-bold flex items-center justify-center gap-1.5 no-underline"
                  style={{
                    background: 'var(--ok-bg)',
                    borderColor: 'var(--ok)',
                    color: 'var(--ok)',
                  }}
                >
                  <Download size={14} />
                  <span>ჩამოტვირთვა ({exportedName})</span>
                </a>
              )}

              {notice && (
                <div className="text-xs font-semibold" style={{ color: 'var(--subj-text)' }}>
                  {notice}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
