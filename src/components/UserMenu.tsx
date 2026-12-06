import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  Check,
  ChevronDown,
  LogIn,
  LogOut,
  MessageCircle,
  Settings,
  Trash2,
  UserCog,
} from 'lucide-react';
import type { TrackMode, UserProfile } from '../types';
import { getInitials, getTrackLabel } from '../utils/platform';
import { HudIcon } from './HudIcon';

import type { ParamSection } from './ParametersModal';

interface UserMenuProps {
  profile: UserProfile;
  track: TrackMode;
  isAuthenticated: boolean;
  onUpdateAvatar: (dataUrl: string) => void;
  onSaveName: (name: string) => Promise<void> | void;
  onOpenParameters: (section?: ParamSection) => void;
  onOpenChat: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const UserMenu: React.FC<UserMenuProps> = ({
  profile,
  track,
  isAuthenticated,
  onUpdateAvatar,
  onSaveName,
  onOpenParameters,
  onOpenChat,
  onOpenAuth,
  onLogout,
}) => {
  const [open, setOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftName(profile.name);
  }, [profile.name]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;

    // Resize image cleanly to max 256px so localStorage/user_metadata remains lightweight
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onUpdateAvatar(canvas.toDataURL('image/jpeg', 0.85));
        } else if (typeof reader.result === 'string') {
          onUpdateAvatar(reader.result);
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const commitName = async () => {
    const trimmed = draftName.trim();
    if (trimmed) {
      await onSaveName(trimmed);
    }
    setEditingName(false);
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className="ep-btn flex items-center gap-2 !py-1.5 !pl-1.5 !pr-2.5 !rounded-full"
        style={{
          borderColor: open ? 'var(--subj-accent)' : 'var(--border)',
          background: open ? 'var(--subj-soft)' : 'var(--card)',
        }}
      >
        {profile.avatarUrl ? (
          <img
            src={profile.avatarUrl}
            alt={profile.name}
            className="w-8 h-8 rounded-full object-cover shrink-0 border border-[var(--border)]"
          />
        ) : (
          <span
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0"
            style={{
              background: 'var(--subj-accent)',
              color: '#fff',
            }}
          >
            {getInitials(profile.name)}
          </span>
        )}
        <span className="hidden sm:inline text-sm font-semibold max-w-[130px] truncate">
          {profile.name}
        </span>
        <ChevronDown
          size={15}
          className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          style={{ color: 'var(--muted)' }}
        />
      </button>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoChange}
      />

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed sm:absolute right-3 sm:right-0 top-[68px] sm:top-[calc(100%+8px)] w-[min(300px,calc(100vw-24px))] z-[960] rounded-2xl p-3.5 shadow-2xl"
            style={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              boxShadow: '0 18px 48px rgba(0, 0, 0, 0.42)',
            }}
          >
            <div
              className="flex items-center gap-3 pb-3 mb-2.5"
              style={{ borderBottom: '1px solid var(--border)' }}
            >
              <div className="relative shrink-0 group">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="w-12 h-12 rounded-full object-cover border-2"
                    style={{ borderColor: 'var(--subj-accent)' }}
                  />
                ) : (
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center font-extrabold text-base border-2"
                    style={{
                      background: 'var(--subj-soft)',
                      color: 'var(--subj-text)',
                      borderColor: 'var(--subj-accent)',
                    }}
                  >
                    {getInitials(profile.name)}
                  </div>
                )}
                <button
                  type="button"
                  title="პროფილის ფოტოს შეცვლა"
                  onClick={() => fileRef.current?.click()}
                  className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center cursor-pointer shadow"
                  style={{
                    background: 'var(--subj-accent)',
                    color: '#fff',
                    border: '2px solid var(--card)',
                  }}
                >
                  <Camera size={12} />
                </button>
              </div>

              <div className="min-w-0 flex-1">
                {editingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitName();
                        if (e.key === 'Escape') setEditingName(false);
                      }}
                      className="ep-input !py-1 !px-2 text-sm w-full min-h-[32px]"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={commitName}
                      aria-label="შენახვა"
                      className="ep-btn primary !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center justify-center"
                    >
                      <Check size={14} strokeWidth={2.2} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="text-left font-bold text-sm truncate w-full hover:underline cursor-pointer"
                    title="სახელის შეცვლა"
                  >
                    {profile.name}
                  </button>
                )}
                <div className="text-xs truncate mt-0.5" style={{ color: 'var(--muted)' }}>
                  {profile.email || 'ლოკალური პროფილი'}
                </div>
                <div className="text-[11px] font-semibold mt-0.5 inline-flex items-center gap-1" style={{ color: 'var(--subj-text)' }}>
                  <HudIcon icon={track === 'bssa' ? 'bssa' : track === 'personal' ? 'personal' : 'georgian'} size={12} />
                  <span>{getTrackLabel(track)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => fileRef.current?.click()}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-left transition-colors cursor-pointer hover:bg-[var(--card-hover)]"
              >
                <Camera size={16} />
                <span>პროფილის ფოტოს შეცვლა</span>
              </button>

              {profile.avatarUrl && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => onUpdateAvatar('')}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-left transition-colors cursor-pointer hover:bg-[var(--card-hover)]"
                  style={{ color: 'var(--muted)' }}
                >
                  <Trash2 size={14} />
                  <span>ფოტოს წაშლა</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onOpenParameters('account');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-left transition-colors cursor-pointer hover:bg-[var(--card-hover)]"
              >
                <UserCog size={16} />
                <span>ანგარიშის მართვა</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onOpenParameters('main');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-left transition-colors cursor-pointer hover:bg-[var(--card-hover)]"
              >
                <Settings size={16} />
                <span>პარამეტრები</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onOpenChat();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-left transition-colors cursor-pointer hover:bg-[var(--card-hover)]"
              >
                <MessageCircle size={16} />
                <span>სასაუბრო ჩატი</span>
              </button>

              <div className="my-1" style={{ borderTop: '1px solid var(--border)' }} />

              {isAuthenticated ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-left transition-colors cursor-pointer hover:bg-[var(--bad-bg)]"
                  style={{ color: 'var(--bad)' }}
                >
                  <LogOut size={16} />
                  <span>გასვლა</span>
                </button>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onOpenAuth();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-left transition-colors cursor-pointer hover:bg-[var(--card-hover)]"
                  style={{ color: 'var(--subj-text)' }}
                >
                  <LogIn size={16} />
                  <span>შესვლა / რეგისტრაცია</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
