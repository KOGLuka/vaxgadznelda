import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Provider, SupabaseClient } from '@supabase/supabase-js';
import { ExternalLink, X } from 'lucide-react';
import { GEORGIAN_UNIVERSITIES, type UniversityInfo } from '../data/universities';

export interface AuthSuccessProfileMeta {
  name?: string;
  universityId?: string;
  universityName?: string;
  facultyId?: string;
  facultyName?: string;
}

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'signup';
  onClose: () => void;
  sb: SupabaseClient | null;
  universities?: UniversityInfo[];
  onSuccess: (meta?: AuthSuccessProfileMeta) => void;
}

function localizeAuthError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('invalid login credentials')) return 'ელფოსტა ან პაროლი არასწორია.';
  if (m.includes('user already registered')) return 'ეს ელფოსტა უკვე რეგისტრირებულია. სცადე შესვლა.';
  if (m.includes('email not confirmed')) return 'ჯერ დაადასტურე ელფოსტა გამოგზავნილი ბმულით.';
  if (m.includes('rate limit')) return 'ძალიან ბევრი მცდელობა. სცადე რამდენიმე წუთში.';
  if (m.includes('at least')) return 'პაროლი უნდა შეიცავდეს მინიმუმ 6 სიმბოლოს.';
  if (m.includes('unsupported provider') || m.includes('provider is not enabled')) {
    return 'ეს პროვაიდერი ჯერ არ არის ჩართული Supabase Authentication > Providers პანელში.';
  }
  return msg;
}

function isTrustedOAuthOrigin(origin: string): boolean {
  if (typeof window === 'undefined') return false;
  if (origin === window.location.origin) return true;
  try {
    const u = new URL(origin);
    if (u.hostname.endsWith('.run.app')) return true;
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return true;
  } catch {
    return false;
  }
  return false;
}

const OAUTH_PROVIDERS: {
  id: Provider;
  label: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'google',
    label: 'Google',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
        />
      </svg>
    ),
  },
  {
    id: 'github',
    label: 'GitHub',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55 0-.27-.01-1.16-.02-2.1-3.2.69-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.38-5.25 5.67.41.35.78 1.05.78 2.12 0 1.53-.01 2.77-.01 3.15 0 .31.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
      </svg>
    ),
  },
  {
    id: 'discord',
    label: 'Discord',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="#5865F2" aria-hidden="true">
        <path d="M20.32 4.37a19.8 19.8 0 0 0-4.93-1.51.07.07 0 0 0-.08.04c-.21.38-.45.87-.61 1.26a18.27 18.27 0 0 0-5.4 0c-.16-.4-.41-.88-.62-1.26a.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.93 1.51.07.07 0 0 0-.03.03C.53 9.04-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.07.07 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.07.07 0 0 1 .08.01c.12.1.25.2.37.29a.08.08 0 0 1 0 .13c-.6.35-1.22.65-1.88.89a.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.83 19.83 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.17-.84-9.67-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
      </svg>
    ),
  },
  {
    id: 'facebook',
    label: 'Facebook',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="#1877F2" aria-hidden="true">
        <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.95.93-1.95 1.88v2.26h3.33l-.53 3.5h-2.8V24C19.61 23.1 24 18.1 24 12.07Z" />
      </svg>
    ),
  },
];

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
  sb,
  universities = GEORGIAN_UNIVERSITIES,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [universityId, setUniversityId] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [oauthLoadingProvider, setOauthLoadingProvider] = useState<Provider | null>(null);
  const [fallbackOAuthUrl, setFallbackOAuthUrl] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setMsg('');
      setFallbackOAuthUrl(null);
      setOauthLoadingProvider(null);
    }
  }, [isOpen, initialMode]);

  const selectedUniversity = useMemo(
    () => universities.find((u) => u.id === universityId) || null,
    [universities, universityId]
  );

  const selectedFaculty = useMemo(
    () => selectedUniversity?.faculties.find((f) => f.id === facultyId) || null,
    [selectedUniversity, facultyId]
  );

  // Listen for OAuth popup completion via /auth/callback postMessage
  useEffect(() => {
    if (!isOpen || !sb) return;

    const handleOAuthMessage = async (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      const data = event.data as {
        type?: string;
        search?: string;
        hash?: string;
      } | null;
      if (!data || data.type !== 'EP_OAUTH_CALLBACK') return;

      setOauthLoadingProvider(null);
      setFallbackOAuthUrl(null);
      setLoading(true);
      setMsg('მთავრდება ავტორიზაცია...');

      try {
        const searchParams = new URLSearchParams(data.search || '');
        const hashClean = (data.hash || '').replace(/^#/, '');
        const hashParams = new URLSearchParams(hashClean);

        const errDesc =
          searchParams.get('error_description') ||
          hashParams.get('error_description') ||
          searchParams.get('error') ||
          hashParams.get('error');
        if (errDesc) {
          setMsg(localizeAuthError(errDesc));
          return;
        }

        const code = searchParams.get('code');
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');

        if (code) {
          const { error } = await sb.auth.exchangeCodeForSession(code);
          if (error) {
            setMsg(localizeAuthError(error.message));
            return;
          }
        } else if (accessToken && refreshToken) {
          const { error } = await sb.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) {
            setMsg(localizeAuthError(error.message));
            return;
          }
        } else {
          // Check if Supabase session already synced via shared storage
          const { data: sessionData } = await sb.auth.getSession();
          if (!sessionData?.session) {
            setMsg('ავტორიზაციის ტოკენი ვერ მოიძებნა. სცადე თავიდან.');
            return;
          }
        }

        const metaPayload: AuthSuccessProfileMeta | undefined =
          selectedUniversity || selectedFaculty || name.trim()
            ? {
                name: name.trim() || undefined,
                universityId: selectedUniversity?.id || undefined,
                universityName: selectedUniversity?.name || undefined,
                facultyId: selectedFaculty?.id || undefined,
                facultyName: selectedFaculty?.name || undefined,
              }
            : undefined;

        setMsg('');
        onSuccess(metaPayload);
        onClose();
      } finally {
        setLoading(false);
        try {
          if (popupRef.current && !popupRef.current.closed) {
            popupRef.current.close();
          }
        } catch {
          // ignore
        }
        popupRef.current = null;
      }
    };

    window.addEventListener('message', handleOAuthMessage);
    return () => window.removeEventListener('message', handleOAuthMessage);
  }, [isOpen, sb, selectedUniversity, selectedFaculty, name, onSuccess, onClose]);

  const handleOAuthLogin = async (provider: Provider) => {
    if (!sb) {
      setMsg('Supabase კავშირი არ არის კონფიგურირებული.');
      return;
    }
    setMsg('');
    setFallbackOAuthUrl(null);
    setOauthLoadingProvider(provider);

    try {
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined;

      const { data, error } = await sb.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error || !data?.url) {
        setOauthLoadingProvider(null);
        setMsg(
          localizeAuthError(error?.message || 'პროვაიდერის ბმული ვერ გენერირდა.')
        );
        return;
      }

      const w = 540;
      const h = 680;
      const left = Math.max(0, Math.round((window.screen.width - w) / 2));
      const top = Math.max(0, Math.round((window.screen.height - h) / 2));
      const popup = window.open(
        data.url,
        'ep_oauth_popup',
        `width=${w},height=${h},left=${left},top=${top},scrollbars=yes,resizable=yes`
      );

      if (!popup || popup.closed || typeof popup.closed === 'undefined') {
        setOauthLoadingProvider(null);
        setFallbackOAuthUrl(data.url);
        setMsg('ბრაუზერმა დაბლოკა ამომხტარი ფანჯარა. დააჭირე ქვემოთ არსებულ ბმულს გასახსნელად.');
        return;
      }

      popupRef.current = popup;
      setMsg('გაიხსნა ავტორიზაციის ფანჯარა — დაასრულე შესვლა იქ...');

      const pollTimer = window.setInterval(async () => {
        if (popup.closed) {
          window.clearInterval(pollTimer);
          setOauthLoadingProvider(null);
          const { data: sess } = await sb.auth.getSession();
          if (sess?.session) {
            setMsg('');
            onSuccess();
            onClose();
          }
        }
      }, 600);
    } catch (err) {
      setOauthLoadingProvider(null);
      setMsg(
        localizeAuthError(
          err instanceof Error ? err.message : 'OAuth ავტორიზაცია ვერ მოხერხდა.'
        )
      );
    }
  };

  const doAuth = async (signup: boolean) => {
    if (!sb) {
      setMsg('Supabase კავშირი არ არის კონფიგურირებული. შეამოწმე პარამეტრები.');
      return;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 6) {
      setMsg('ჩაწერე ელფოსტა და მინიმუმ 6 სიმბოლოიანი პაროლი.');
      return;
    }

    const cleanName = name.trim();
    const metaPayload: AuthSuccessProfileMeta = {
      name: cleanName || undefined,
      universityId: selectedUniversity?.id || undefined,
      universityName: selectedUniversity?.name || undefined,
      facultyId: selectedFaculty?.id || undefined,
      facultyName: selectedFaculty?.name || undefined,
    };

    setLoading(true);
    setMsg('მოწმდება...');
    try {
      const res = signup
        ? await sb.auth.signUp({
            email: trimmedEmail,
            password,
            options: {
              emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
              data: {
                name: cleanName || trimmedEmail.split('@')[0],
                university_id: selectedUniversity?.id || '',
                university_name: selectedUniversity?.name || '',
                faculty_id: selectedFaculty?.id || '',
                faculty_name: selectedFaculty?.name || '',
              },
            },
          })
        : await sb.auth.signInWithPassword({ email: trimmedEmail, password });
      if (res.error) {
        setMsg(localizeAuthError(res.error.message));
        return;
      }
      if (res.data?.session) {
        setMsg('');
        onSuccess(signup ? metaPayload : undefined);
        onClose();
      } else {
        if (signup) {
          onSuccess(metaPayload);
        }
        setMsg('გაიგზავნა დადასტურების წერილი. დაადასტურე ელფოსტა და შემდეგ შედი.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!sb) {
      setMsg('Supabase კავშირი არ არის ხელმისაწვდომი.');
      return;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setMsg('ჩაწერე ელფოსტა პაროლის აღსადგენად.');
      return;
    }
    setLoading(true);
    setMsg('იგზავნება აღდგენის ბმული...');
    try {
      const { error } = await sb.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      });
      if (error) {
        setMsg(localizeAuthError(error.message));
      } else {
        setMsg('პაროლის აღდგენის ბმული გაიგზავნა შენს ელფოსტაზე.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[990] flex items-center justify-center p-4"
          style={{
            background: 'rgba(5, 8, 20, 0.85)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="dl-modal-panel w-full max-w-[440px] max-h-[90dvh] overflow-y-auto nice-scroll p-5"
          >
            <div className="flex items-start justify-between gap-2 mb-1">
              <h2 className="m-0 text-lg font-extrabold">ერთიანი საგამოცდო პლატფორმა</h2>
              <button
                type="button"
                onClick={onClose}
                className="ep-btn !p-1.5 min-w-[34px] min-h-[34px]"
                aria-label="დახურვა"
              >
                <X size={16} />
              </button>
            </div>
            <div className="text-xs mb-3.5" style={{ color: 'var(--muted)' }}>
              შედი Google-ით, სხვა პლატფორმით ან ელფოსტით, რომ პროგრესი, ფაკულტეტი და კრებულები შეინახოს.
            </div>

            {/* Social / OAuth Providers */}
            <div className="mb-3.5">
              <div className="grid grid-cols-2 gap-2">
                {OAUTH_PROVIDERS.map((prov) => {
                  const isBusy = oauthLoadingProvider === prov.id;
                  return (
                    <button
                      key={prov.id}
                      type="button"
                      disabled={loading || Boolean(oauthLoadingProvider)}
                      onClick={() => handleOAuthLogin(prov.id)}
                      className="ep-btn !py-2 !px-3 text-xs font-bold flex items-center justify-center gap-2 min-h-[40px] disabled:opacity-60"
                      style={{
                        background: 'var(--card-2)',
                        borderColor: 'var(--border)',
                      }}
                    >
                      {prov.icon}
                      <span>{isBusy ? 'იხსნება…' : `${prov.label}-ით შესვლა`}</span>
                    </button>
                  );
                })}
              </div>

              {fallbackOAuthUrl && (
                <a
                  href={fallbackOAuthUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 ep-btn primary w-full text-xs flex items-center justify-center gap-1.5 no-underline"
                >
                  <ExternalLink size={14} />
                  <span>გახსენი ავტორიზაცია ახალ ფანჯარაში</span>
                </a>
              )}
            </div>

            <div className="flex items-center gap-2.5 my-3 text-[11px]" style={{ color: 'var(--muted)' }}>
              <span className="flex-1 h-px" style={{ background: 'var(--border)' }} />
              <span>ან ელფოსტით</span>
              <span className="flex-1 h-px" style={{ background: 'var(--border)' }} />
            </div>

            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-xl mb-3.5"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setMsg('');
                }}
                className="py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors"
                style={{
                  background: mode === 'login' ? 'var(--subj-soft)' : 'transparent',
                  color: mode === 'login' ? 'var(--subj-text)' : 'var(--muted)',
                }}
              >
                შესვლა
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setMsg('');
                }}
                className="py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors"
                style={{
                  background: mode === 'signup' ? 'var(--subj-soft)' : 'transparent',
                  color: mode === 'signup' ? 'var(--subj-text)' : 'var(--muted)',
                }}
              >
                რეგისტრაცია
              </button>
            </div>

            {mode === 'signup' && (
              <div className="space-y-2.5 mb-2.5">
                <input
                  type="text"
                  placeholder="სახელი და გვარი (სასურველია)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="ep-input w-full"
                />

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                    უნივერსიტეტი (ფაკულტეტელების მოსაძებნად)
                  </label>
                  <select
                    value={universityId}
                    onChange={(e) => {
                      setUniversityId(e.target.value);
                      setFacultyId('');
                    }}
                    className="ep-select w-full text-xs"
                  >
                    <option value="">აირჩიე უნივერსიტეტი (არასავალდებულო)…</option>
                    {universities.map((uni) => (
                      <option key={uni.id} value={uni.id}>
                        {uni.shortName} — {uni.name}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedUniversity && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                      ფაკულტეტი ({selectedUniversity.shortName})
                    </label>
                    <select
                      value={facultyId}
                      onChange={(e) => setFacultyId(e.target.value)}
                      className="ep-select w-full text-xs"
                    >
                      <option value="">აირჩიე ფაკულტეტი…</option>
                      {selectedUniversity.faculties.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.places} ადგილი)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <input
              type="email"
              placeholder="ელფოსტა"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="ep-input w-full mb-2.5"
            />
            <input
              type="password"
              placeholder="პაროლი (მინ. 6 სიმბოლო)"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') doAuth(mode === 'signup');
              }}
              className="ep-input w-full mb-3"
            />

            <button
              type="button"
              disabled={loading || Boolean(oauthLoadingProvider)}
              onClick={() => doAuth(mode === 'signup')}
              className="ep-btn primary ep-oct-btn w-full"
            >
              {mode === 'signup' ? 'ანგარიშის შექმნა' : 'შესვლა'}
            </button>

            {mode === 'login' && (
              <div className="mt-2.5 flex justify-end">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleResetPassword}
                  className="text-[11px] font-semibold underline opacity-80 hover:opacity-100 cursor-pointer bg-transparent border-0 p-0"
                  style={{ color: 'var(--muted)' }}
                >
                  დაგავიწყდა პაროლი?
                </button>
              </div>
            )}

            {msg && (
              <div className="mt-2.5 text-xs min-h-[1.2em]" style={{ color: 'var(--subj-text)' }}>
                {msg}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
