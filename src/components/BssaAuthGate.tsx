import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { BssaUser } from '../types';
import { apiFetch, getApiBaseUrl, setApiBaseUrl } from '../utils/api';

interface BssaAuthGateProps {
  clientUid: string;
  onAuthenticated: (user: BssaUser, token: string) => void;
  onSwitchToAbiturient: () => void;
  onOpenServerSettings?: () => void;
}

export const BssaAuthGate: React.FC<BssaAuthGateProps> = ({
  clientUid,
  onAuthenticated,
  onSwitchToAbiturient,
}) => {
  const [passcode, setPasscode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const customApiUrl = getApiBaseUrl();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanCode = passcode.trim();
    if (!cleanCode) {
      setError('შეიყვანე კოდური სიტყვა / პაროლი.');
      return;
    }

    setBusy(true);
    try {
      const res = await apiFetch('/api/auth/bssa/passcode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: cleanCode, uid: clientUid }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setError(
          res.status === 404 || res.status === 200
            ? 'Cloudflare Pages-ის /api/* ფუნქცია ვერ მოიძებნა (დარწმუნდი, რომ დეპლოი functions/ საქაღალდითაა გაშვებული).'
            : `სერვერმა დააბრუნა არა-JSON პასუხი (HTTP ${res.status}). შეამოწმე Cloudflare Variables და Functions ლოგები.`
        );
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.user) {
        setError(data?.error || 'კოდური სიტყვა არასწორია.');
        return;
      }
      onAuthenticated(data.user as BssaUser, String(data.token || ''));
    } catch {
      setError(
        customApiUrl
          ? `სერვერთან (${customApiUrl}) კავშირი ვერ მოხერხდა.`
          : 'სერვერთან (/api/*) დაკავშირება ვერ მოხერხდა.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dl-modal-panel max-w-[500px] mx-auto my-6 p-5 sm:p-7">
      <div className="flex items-start gap-3 mb-4">
        <span
          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          style={{
            background: 'var(--subj-soft)',
            color: 'var(--subj-text)',
            border: '1px solid var(--subj-accent)',
          }}
        >
          <GraduationCap size={22} />
        </span>
        <div>
          <h2 className="m-0 text-base sm:text-lg font-extrabold flex items-center gap-1.5">
            <Lock size={15} style={{ color: 'var(--subj-accent)' }} />
            <span>ბსსა სტუდენტების განყოფილება</span>
          </h2>
          <p className="m-0 mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            ბსსა-ს ტესტებზე, ლექტორებსა და განრიგზე წვდომისთვის შეიყვანე კოდური სიტყვა
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-bold mb-1" style={{ color: 'var(--muted)' }}>
            კოდური სიტყვა / პაროლი
          </label>
          <div className="relative">
            <KeyRound
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--muted)' }}
            />
            <input
              type={showPass ? 'text' : 'password'}
              autoFocus
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="შეიყვანე საიდუმლო სიტყვა…"
              required
              className="ep-input w-full !pl-9 !pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 opacity-70 hover:opacity-100 bg-transparent border-0 cursor-pointer"
              style={{ color: 'var(--muted)' }}
              aria-label={showPass ? 'დამალვა' : 'ჩვენება'}
            >
              {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        {error && (
          <div
            className="rounded-xl px-3 py-2 text-xs font-semibold space-y-2"
            style={{
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: 'var(--bad)',
            }}
          >
            <div className="flex items-start gap-1.5">
              <AlertTriangle size={14} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {customApiUrl && (
              <button
                type="button"
                onClick={() => {
                  setApiBaseUrl('');
                  setError('');
                }}
                className="ep-btn !py-1 !px-2.5 text-[11px] inline-flex items-center gap-1"
              >
                <RotateCcw size={12} />
                <span>მითითებული API URL-ის გასუფთავება (/api/*)</span>
              </button>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={busy || !passcode.trim()}
          className="ep-btn primary ep-oct-btn w-full min-h-[44px] flex items-center justify-center gap-2 font-bold disabled:opacity-50"
        >
          <ShieldCheck size={16} />
          <span>{busy ? 'მოწმდება...' : 'ბსსა გრაფაში შესვლა'}</span>
        </button>
      </form>

      <div
        className="mt-4 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <span style={{ color: 'var(--muted)' }}>აბიტურიენტების განყოფილება ღიაა პაროლის გარეშე</span>
        <button
          type="button"
          onClick={onSwitchToAbiturient}
          className="ep-btn !py-1.5 !px-3 text-xs min-h-[34px] inline-flex items-center gap-1"
        >
          <span>აბიტურიენტებზე გადასვლა</span>
          <ArrowRight size={13} />
        </button>
      </div>
    </div>
  );
};
