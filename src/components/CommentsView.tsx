import React, { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MessageSquare } from 'lucide-react';
import type { UserControlRecord, UserProfile } from '../types';
import { CommentsSection } from './CommentsSection';

interface CommentsViewProps {
  sb: SupabaseClient | null;
  clientUid: string;
  profile: UserProfile;
  isAdmin?: boolean;
  myControlStatus?: UserControlRecord | null;
}

const CHANNELS: { id: string; label: string; desc: string }[] = [
  {
    id: 'general',
    label: 'ზოგადი დისკუსია',
    desc: 'სასწავლო რჩევები, გამოცდილების გაზიარება და კითხვები სტუდენტებს შორის.',
  },
  {
    id: 'bssa',
    label: 'ბსსა სტუდენტები',
    desc: 'ბათუმის სახელმწიფო საზღვაო აკადემიის საგნები, ბილეთები და სემესტრული საკითხები.',
  },
  {
    id: 'abiturient',
    label: 'აბიტურიენტები და ეროვნული',
    desc: 'ერთიანი ეროვნული გამოცდები, კოეფიციენტები, გრანტები და სასწავლო მასალები.',
  },
  {
    id: 'universities',
    label: 'უნივერსიტეტები და ფაკულტეტები',
    desc: 'ფაკულტეტების არჩევა, მისაღები ადგილები, პროგრამების შედარება და კურსელების პოვნა.',
  },
  {
    id: 'suggestions',
    label: 'იდეები და უკუკავშირი',
    desc: 'დაწერე რა ფუნქციები ან საგნები გსურს რომ დაემატოს პლატფორმაზე.',
  },
];

export const CommentsView: React.FC<CommentsViewProps> = ({
  sb,
  clientUid,
  profile,
  isAdmin = false,
  myControlStatus,
}) => {
  const [activeChannelId, setActiveChannelId] = useState<string>('general');
  const activeChannel = CHANNELS.find((c) => c.id === activeChannelId) || CHANNELS[0];

  return (
    <section className="space-y-4">
      <div
        className="rounded-2xl p-5 space-y-3"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <MessageSquare size={14} style={{ color: 'var(--subj-accent)' }} />
              <span>სტუდენტური ფორუმი და დისკუსიები</span>
            </div>
            <h1 className="m-0 mt-1 text-xl sm:text-2xl font-extrabold">
              კომენტარების სესია
            </h1>
            <p className="m-0 mt-1 text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
              აირჩიე სასურველი თემატური არხი, დაუსვი კითხვა კურსელებს ან განიხილე უნივერსიტეტები და გამოცდები.
            </p>
          </div>
          {profile.universityName && (
            <div
              className="rounded-xl px-3 py-2 text-xs"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="font-bold">{profile.universityName}</div>
              {profile.facultyName && (
                <div style={{ color: 'var(--muted)' }}>{profile.facultyName}</div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {CHANNELS.map((ch) => {
            const active = ch.id === activeChannelId;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setActiveChannelId(ch.id)}
                className={`ep-btn !py-2 !px-3 text-xs font-bold ${active ? 'primary' : ''}`}
              >
                {ch.label}
              </button>
            );
          })}
        </div>
      </div>

      <CommentsSection
        sb={sb}
        clientUid={clientUid}
        profile={profile}
        threadKey={activeChannel.id}
        title={activeChannel.label}
        subtitle={activeChannel.desc}
        isAdmin={isAdmin}
        myControlStatus={myControlStatus}
      />
    </section>
  );
};
