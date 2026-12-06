import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  GraduationCap,
  Mail,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { LecturerItem, ScheduleSlot, TrackMode, WeekdayIdx } from '../types';
import { apiFetch } from '../utils/api';
import {
  createSbLecturer,
  deleteSbLecturer,
  fetchSbLecturers,
} from '../utils/supabaseService';

interface LecturersViewProps {
  sb?: SupabaseClient | null;
  track: TrackMode;
  clientUid: string;
  isAdmin?: boolean;
  onMessageLecturer: (lecturer: LecturerItem) => void;
  onAddConsultationToSchedule: (slot: Omit<ScheduleSlot, 'id'>) => void;
}

export const LecturersView: React.FC<LecturersViewProps> = ({
  sb,
  track,
  clientUid,
  isAdmin = false,
  onMessageLecturer,
  onAddConsultationToSchedule,
}) => {
  const [lecturers, setLecturers] = useState<LecturerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState('');
  const [filterTrack, setFilterTrack] = useState<'all' | TrackMode>('all');
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState('');
  const useServerFallbackRef = useRef(false);

  // Form state
  const [name, setName] = useState('');
  const [title, setTitle] = useState('ასოცირებული პროფესორი');
  const [department, setDepartment] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [lectTrack, setLectTrack] = useState<TrackMode | 'both'>(track);
  const [email, setEmail] = useState('');
  const [officeHours, setOfficeHours] = useState('ორშ, ოთხ · 15:00–17:00');
  const [roomOrLink, setRoomOrLink] = useState('');
  const [bio, setBio] = useState('');

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2800);
  };

  const fetchLecturers = useCallback(async () => {
    setLoading(true);
    try {
      if (sb && !useServerFallbackRef.current) {
        const sbRes = await fetchSbLecturers(sb);
        if (sbRes.ok) {
          setLecturers(sbRes.data);
          return;
        }
        if (!sbRes.fallback) return;
        useServerFallbackRef.current = true;
      }

      const res = await apiFetch('/api/lecturers');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.lecturers)) {
          setLecturers(data.lecturers);
        }
      }
    } catch {
      // ignore offline
    } finally {
      setLoading(false);
    }
  }, [sb]);

  useEffect(() => {
    fetchLecturers();
  }, [fetchLecturers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!name.trim() || !subjectName.trim()) return;
    const payload = {
      name: name.trim(),
      title: title.trim(),
      department: department.trim() || 'აკადემიური კათედრა',
      subjectName: subjectName.trim(),
      track: lectTrack,
      email: email.trim() || undefined,
      officeHours: officeHours.trim() || 'შეთანხმებით',
      roomOrLink: roomOrLink.trim() || undefined,
      bio: bio.trim() || undefined,
      ownerUid: clientUid,
    };

    try {
      if (sb && !useServerFallbackRef.current) {
        const sbRes = await createSbLecturer(sb, payload);
        if (sbRes.ok) {
          setLecturers((prev) => [sbRes.data, ...prev]);
          setName('');
          setDepartment('');
          setSubjectName('');
          setEmail('');
          setRoomOrLink('');
          setBio('');
          setShowForm(false);
          showNotice('ლექტორი დაემატა Supabase დირექტორიაში');
          return;
        }
        if (!sbRes.fallback) {
          showNotice(`შეცდომა: ${sbRes.error || 'დამატება ვერ მოხერხდა'}`);
          return;
        }
        useServerFallbackRef.current = true;
      }

      const res = await apiFetch('/api/lecturers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice(`შეცდომა: ${data?.error || 'დამატება ვერ მოხერხდა'}`);
        return;
      }
      if (data.lecturer) {
        setLecturers((prev) => [data.lecturer, ...prev]);
      }
      setName('');
      setDepartment('');
      setSubjectName('');
      setEmail('');
      setRoomOrLink('');
      setBio('');
      setShowForm(false);
      showNotice('ლექტორი დაემატა დირექტორიაში');
    } catch {
      showNotice('შეცდომა: კავშირი ვერ მოხერხდა');
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    try {
      if (sb && !useServerFallbackRef.current) {
        const sbRes = await deleteSbLecturer(sb, id);
        if (sbRes.ok) {
          setLecturers((prev) => prev.filter((l) => l.id !== id));
          showNotice('ლექტორი წაიშალა სიიდან.');
          return;
        }
        if (!sbRes.fallback) return;
        useServerFallbackRef.current = true;
      }

      const res = await apiFetch(
        `/api/lecturers/${encodeURIComponent(id)}?uid=${encodeURIComponent(clientUid)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setLecturers((prev) => prev.filter((l) => l.id !== id));
        showNotice('ლექტორი წაიშალა სიიდან.');
      }
    } catch {
      // ignore
    }
  };

  const handleScheduleQuickAdd = (l: LecturerItem) => {
    // Detect day from officeHours text or fallback to Monday (0)
    const oh = (l.officeHours || '').toLowerCase();
    let day: WeekdayIdx = 0;
    if (oh.includes('სამშ')) day = 1;
    else if (oh.includes('ოთხ')) day = 2;
    else if (oh.includes('ხუთ')) day = 3;
    else if (oh.includes('პარ')) day = 4;
    else if (oh.includes('შაბ')) day = 5;

    const timeMatch = (l.officeHours || '').match(/(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/);
    const startTime = timeMatch ? timeMatch[1].padStart(5, '0') : '15:00';
    const endTime = timeMatch ? timeMatch[2].padStart(5, '0') : '16:30';

    onAddConsultationToSchedule({
      day,
      startTime,
      endTime,
      title: `კონსულტაცია: ${l.subjectName}`,
      kind: 'consultation',
      lecturer: l.name,
      location: l.roomOrLink || 'კათედრა',
      color: l.track === 'abiturient' ? '#a78bfa' : '#38bdf8',
      completed: false,
    });
    showNotice(`„${l.name}“ დაემატა შენს განრიგში!`);
  };

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return lecturers.filter((l) => {
      if (filterTrack !== 'all' && l.track !== 'both' && l.track !== filterTrack) return false;
      if (!q) return true;
      const hay = `${l.name} ${l.title} ${l.department} ${l.subjectName} ${l.bio || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [lecturers, searchQ, filterTrack]);

  return (
    <div id="view-lecturers" className="card space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-lg font-extrabold flex items-center gap-2">
            <GraduationCap size={20} style={{ color: 'var(--subj-accent)' }} />
            <span>ლექტორებისა და მენტორების დირექტორია</span>
          </h2>
          <div className="sub mt-0.5">
            მიწერე ლექტორს პირად ჩატში (DM) ან დაამატე კონსულტაცია შენს კვირის განრიგში
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className={`ep-btn ${showForm ? 'active' : 'primary'} !py-2 !px-3.5 text-xs min-h-[38px] inline-flex items-center gap-1.5`}
          >
            {showForm ? <X size={15} /> : <Plus size={15} />}
            <span>{showForm ? 'დახურვა' : 'ლექტორის დამატება'}</span>
          </button>
        )}
      </div>

      {notice && (
        <div
          className="rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5"
          style={{
            background: 'var(--card-2)',
            border: '1px solid var(--subj-accent)',
            color: notice.startsWith('შეცდომა') ? 'var(--bad)' : 'var(--ok)',
          }}
        >
          {notice.startsWith('შეცდომა') ? (
            <AlertTriangle size={14} className="shrink-0" />
          ) : (
            <CheckCircle2 size={14} className="shrink-0" />
          )}
          <span>{notice}</span>
        </div>
      )}

      {/* Add custom lecturer form (Admin Only) */}
      {isAdmin && showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl p-4 space-y-3"
          style={{
            background: 'var(--card-2)',
            border: '1px solid var(--subj-accent)',
          }}
        >
          <div className="text-sm font-extrabold">ახალი ლექტორის / რეპეტიტორის დამატება</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="სახელი და გვარი *"
              required
              className="ep-input"
            />
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="სტატუსი (მაგ: ასოც. პროფესორი)"
              className="ep-input"
            />
            <input
              type="text"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="საგანი / კურსი *"
              required
              className="ep-input"
            />
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="კათედრა / ფაკულტეტი"
              className="ep-input"
            />
            <input
              type="text"
              value={officeHours}
              onChange={(e) => setOfficeHours(e.target.value)}
              placeholder="კონსულტაციის საათები (მაგ: ორშ · 14:00–16:00)"
              className="ep-input"
            />
            <input
              type="text"
              value={roomOrLink}
              onChange={(e) => setRoomOrLink(e.target.value)}
              placeholder="აუდიტორია ან ონლაინ ბმული"
              className="ep-input"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ელფოსტა (არასავალდებულო)"
              className="ep-input"
            />
            <select
              value={lectTrack}
              onChange={(e) => setLectTrack(e.target.value as TrackMode | 'both')}
              className="ep-select"
            >
              <option value="bssa">ბსსა სტუდენტები</option>
              <option value="abiturient">აბიტურიენტები</option>
              <option value="both">ორივე მიმართულება</option>
            </select>
          </div>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="მოკლე აღწერა ან მიღების წესი..."
            className="ep-textarea w-full"
          />
          <div className="flex justify-end">
            <button type="submit" className="ep-btn primary">
              შენახვა დირექტორიაში
            </button>
          </div>
        </form>
      )}

      {/* Search & Track filter */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--muted)' }}
          />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="ძებნა ლექტორის სახელით, საგნით ან კათედრით..."
            className="ep-input w-full !pl-9 !py-2 text-sm"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {([
            { id: 'all', label: 'ყველა' },
            { id: 'bssa', label: 'ბსსა' },
            { id: 'abiturient', label: 'აბიტურიენტები' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTrack(tab.id)}
              className={`ep-btn !py-1.5 !px-3 text-xs min-h-[36px] ${
                filterTrack === tab.id ? 'active' : ''
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Directory Grid */}
      {loading ? (
        <div className="py-10 text-center text-sm" style={{ color: 'var(--muted)' }}>
          იტვირთება ლექტორების სია…
        </div>
      ) : filtered.length === 0 ? (
        <div
          className="rounded-xl p-8 text-center text-sm space-y-2"
          style={{
            background: 'var(--card-2)',
            border: '1px dashed var(--border)',
            color: 'var(--muted)',
          }}
        >
          <div>
            {lecturers.length === 0
              ? 'ლექტორების სია ამჟამად ცარიელია.'
              : 'მონიშნული ფილტრებით ლექტორები ვერ მოიძებნა.'}
          </div>
          {isAdmin && lecturers.length === 0 && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="ep-btn primary !py-1.5 !px-3.5 text-xs min-h-[36px] inline-flex items-center gap-1.5"
            >
              <Plus size={14} />
              <span>დაამატე პირველი ლექტორი</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((l) => {
            const trackLabel =
              l.track === 'both'
                ? 'ბსსა · აბიტურიენტები'
                : l.track === 'bssa'
                ? 'ბსსა'
                : 'აბიტურიენტები';

            return (
              <div
                key={l.id}
                className="rounded-2xl p-4 flex flex-col justify-between gap-3 transition-colors"
                style={{
                  background: 'var(--card-2)',
                  border: '1px solid var(--border)',
                }}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold" style={{ color: 'var(--subj-text)' }}>
                        {l.title} · {trackLabel}
                      </div>
                      <h3 className="m-0 text-base font-extrabold truncate mt-0.5">{l.name}</h3>
                      <div className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text)' }}>
                        {l.subjectName}
                      </div>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                        {l.department}
                      </div>
                    </div>

                    {isAdmin && !l.builtin && (
                      <button
                        type="button"
                        onClick={() => handleDelete(l.id)}
                        title="ლექტორის წაშლა"
                        className="ep-btn danger-btn !p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  {l.bio && (
                    <p className="m-0 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                      {l.bio}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] pt-1" style={{ color: 'var(--muted)' }}>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} style={{ color: 'var(--subj-accent)' }} />
                      <span>{l.officeHours}</span>
                    </span>
                    {l.roomOrLink && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} style={{ color: 'var(--subj-accent)' }} />
                        <span>{l.roomOrLink}</span>
                      </span>
                    )}
                    {l.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail size={12} style={{ color: 'var(--subj-accent)' }} />
                        <span>{l.email}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center gap-2 pt-2.5"
                  style={{ borderTop: '1px solid var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => onMessageLecturer(l)}
                    className="ep-btn primary !py-1.5 !px-3 text-xs min-h-[36px] flex items-center gap-1.5 flex-1 justify-center"
                  >
                    <MessageCircle size={14} />
                    <span>პირადი მიწერა (DM)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleScheduleQuickAdd(l)}
                    className="ep-btn !py-1.5 !px-3 text-xs min-h-[36px] flex items-center gap-1.5"
                  >
                    <CalendarPlus size={14} />
                    <span>განრიგში</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
