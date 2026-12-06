import React, { useRef, useState } from 'react';
import { Mic, MicOff, Square, X } from 'lucide-react';
import { apiFetch } from '../utils/api';
import type { AppLanguage } from '../utils/i18n';
import { t } from '../utils/i18n';

interface VoiceInputButtonProps {
  onTranscribed: (text: string) => void;
  lang?: AppLanguage;
  className?: string;
  size?: 'sm' | 'md';
}

export const VoiceInputButton: React.FC<VoiceInputButtonProps> = ({
  onTranscribed,
  lang = 'ka',
  className = '',
  size = 'md',
}) => {
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorNotice, setErrorNotice] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    setErrorNotice('');
    chunksRef.current = [];
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setErrorNotice('მიკროფონი მიუწვდომელია ამ ბრაუზერში');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';

      const mr = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mr;

      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mr.onstop = async () => {
        // stop tracks
        stream.getTracks().forEach((trk) => trk.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size === 0) {
          setBusy(false);
          setRecording(false);
          return;
        }

        setBusy(true);
        try {
          const reader = new FileReader();
          reader.onloadend = async () => {
            try {
              const b64Url = String(reader.result || '');
              const b64Data = b64Url.split(',')[1] || '';
              if (!b64Data) {
                setBusy(false);
                setRecording(false);
                return;
              }

              const res = await apiFetch('/api/ai/transcribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  audioBase64: b64Data,
                  mimeType: blob.type || 'audio/webm',
                }),
              });

              const json = await res.json();
              if (res.ok && json.text) {
                onTranscribed(json.text.trim());
              } else {
                setErrorNotice(json.error || 'ხმის ამოცნობა ვერ მოხერხდა');
              }
            } catch (err: unknown) {
              setErrorNotice(err instanceof Error ? err.message : 'შეცდომა ამოცნობისას');
            } finally {
              setBusy(false);
              setRecording(false);
            }
          };
          reader.readAsDataURL(blob);
        } catch {
          setBusy(false);
          setRecording(false);
        }
      };

      mr.start(250);
      setRecording(true);
    } catch {
      setErrorNotice('მიკროფონზე წვდომა უარყოფილია');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const btnDim = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const iconSize = size === 'sm' ? 12 : 14;

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        disabled={busy}
        onClick={recording ? stopRecording : startRecording}
        title={
          recording
            ? t('voice_recording', lang)
            : busy
            ? t('voice_transcribing', lang)
            : t('voice_input_tooltip', lang)
        }
        aria-label={t('voice_input_tooltip', lang)}
        className={`${btnDim} rounded-lg flex items-center justify-center transition-all cursor-pointer ${className} ${
          recording ? 'animate-pulse' : ''
        }`}
        style={{
          background: recording ? 'rgba(239,68,68,0.2)' : 'transparent',
          color: recording ? 'var(--bad)' : 'var(--muted)',
          border: recording ? '1px solid var(--bad)' : '1px solid transparent',
        }}
      >
        {busy ? (
          <span className="w-3.5 h-3.5 rounded-full border-2 border-t-transparent animate-spin border-current" />
        ) : recording ? (
          <Square size={iconSize} className="fill-current" />
        ) : (
          <Mic size={iconSize} />
        )}
      </button>

      {errorNotice && (
        <div
          className="absolute bottom-full mb-1 left-0 whitespace-nowrap text-[10px] px-2 py-0.5 rounded shadow-lg z-50 font-semibold inline-flex items-center gap-1"
          style={{ background: 'var(--bad)', color: '#fff' }}
          onClick={() => setErrorNotice('')}
        >
          <span>{errorNotice}</span>
          <X size={11} />
        </div>
      )}
    </div>
  );
};
