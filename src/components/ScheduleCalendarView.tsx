import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Edit3,
  MapPin,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { CalendarEvent, ScheduleSlot, WeekdayIdx } from '../types';
import { todayKey } from '../utils/platform';

interface ScheduleCalendarViewProps {
  scheduleItems: ScheduleSlot[];
  calendarEvents: CalendarEvent[];
  onSaveSchedule: (next: ScheduleSlot[]) => void;
  onSaveEvents: (next: CalendarEvent[]) => void;
}

const WEEKDAYS: { idx: WeekdayIdx; short: string; full: string }[] = [
  { idx: 0, short: 'ორშ', full: 'ორშაბათი' },
  { idx: 1, short: 'სამშ', full: 'სამშაბათი' },
  { idx: 2, short: 'ოთხ', full: 'ოთხშაბათი' },
  { idx: 3, short: 'ხუთ', full: 'ხუთშაბათი' },
  { idx: 4, short: 'პარ', full: 'პარასკევი' },
  { idx: 5, short: 'შაბ', full: 'შაბათი' },
  { idx: 6, short: 'კვი', full: 'კვირა' },
];

const MONTHS_KA = [
  'იანვარი',
  'თებერვალი',
  'მარტი',
  'აპრილი',
  'მაისი',
  'ივნისი',
  'ივლისი',
  'აგვისტო',
  'სექტემბერი',
  'ოქტომბერი',
  'ნოემბერი',
  'დეკემბერი',
];

const SLOT_KINDS: Record<ScheduleSlot['kind'], string> = {
  lecture: 'ლექცია',
  seminar: 'სემინარი',
  lab: 'ლაბორატორია',
  consultation: 'კონსულტაცია',
  study: 'სამეცადინო',
};

const EVENT_KINDS: Record<CalendarEvent['kind'], string> = {
  exam: 'ფინალური გამოცდა',
  midterm: 'შუალედური',
  deadline: 'დედლაინი',
  consultation: 'კონსულტაცია',
  study: 'სამეცადინო გეგმა',
};

const COLOR_SWATCHES = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f87171', '#ec4899'];

function getWeekdayMonZero(date: Date): WeekdayIdx {
  return ((date.getDay() + 6) % 7) as WeekdayIdx;
}

function formatIsoDate(y: number, mZero: number, d: number): string {
  return `${y}-${String(mZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const ScheduleCalendarView: React.FC<ScheduleCalendarViewProps> = ({
  scheduleItems,
  calendarEvents,
  onSaveSchedule,
  onSaveEvents,
}) => {
  const [mode, setMode] = useState<'timetable' | 'calendar'>('timetable');
  const [selectedDay, setSelectedDay] = useState<WeekdayIdx>(() => getWeekdayMonZero(new Date()));

  // Timetable Add/Edit Modal/Inline Form
  const [slotFormOpen, setSlotFormOpen] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [slotDay, setSlotDay] = useState<WeekdayIdx>(selectedDay);
  const [slotStart, setSlotStart] = useState('10:00');
  const [slotEnd, setSlotEnd] = useState('11:30');
  const [slotTitle, setSlotTitle] = useState('');
  const [slotKind, setSlotKind] = useState<ScheduleSlot['kind']>('lecture');
  const [slotLecturer, setSlotLecturer] = useState('');
  const [slotLocation, setSlotLocation] = useState('');
  const [slotColor, setSlotColor] = useState(COLOR_SWATCHES[0]);

  // Calendar State
  const todayStr = todayKey();
  const [calCursor, setCalCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [evTitle, setEvTitle] = useState('');
  const [evTime, setEvTime] = useState('11:00');
  const [evKind, setEvKind] = useState<CalendarEvent['kind']>('exam');
  const [evNotes, setEvNotes] = useState('');
  const [evColor, setEvColor] = useState(COLOR_SWATCHES[4]);

  const openNewSlot = (dayPref?: WeekdayIdx) => {
    setEditingSlotId(null);
    setSlotDay(typeof dayPref === 'number' ? dayPref : selectedDay);
    setSlotStart('10:00');
    setSlotEnd('11:30');
    setSlotTitle('');
    setSlotKind('lecture');
    setSlotLecturer('');
    setSlotLocation('');
    setSlotColor(COLOR_SWATCHES[0]);
    setSlotFormOpen(true);
  };

  const openEditSlot = (slot: ScheduleSlot) => {
    setEditingSlotId(slot.id);
    setSlotDay(slot.day);
    setSlotStart(slot.startTime);
    setSlotEnd(slot.endTime);
    setSlotTitle(slot.title);
    setSlotKind(slot.kind);
    setSlotLecturer(slot.lecturer || '');
    setSlotLocation(slot.location || '');
    setSlotColor(slot.color || COLOR_SWATCHES[0]);
    setSlotFormOpen(true);
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotTitle.trim()) return;
    if (editingSlotId) {
      onSaveSchedule(
        scheduleItems.map((s) =>
          s.id === editingSlotId
            ? {
                ...s,
                day: slotDay,
                startTime: slotStart,
                endTime: slotEnd,
                title: slotTitle.trim(),
                kind: slotKind,
                lecturer: slotLecturer.trim() || undefined,
                location: slotLocation.trim() || undefined,
                color: slotColor,
              }
            : s
        )
      );
    } else {
      const created: ScheduleSlot = {
        id: 'sch_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        day: slotDay,
        startTime: slotStart,
        endTime: slotEnd,
        title: slotTitle.trim(),
        kind: slotKind,
        lecturer: slotLecturer.trim() || undefined,
        location: slotLocation.trim() || undefined,
        color: slotColor,
        completed: false,
      };
      onSaveSchedule([...scheduleItems, created]);
    }
    setSelectedDay(slotDay);
    setSlotFormOpen(false);
  };

  const toggleSlotCompleted = (id: string) => {
    onSaveSchedule(
      scheduleItems.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s))
    );
  };

  const deleteSlot = (id: string) => {
    onSaveSchedule(scheduleItems.filter((s) => s.id !== id));
  };

  const groupedByDay = useMemo(() => {
    const map = new Map<WeekdayIdx, ScheduleSlot[]>();
    WEEKDAYS.forEach((w) => map.set(w.idx, []));
    scheduleItems.forEach((slot) => {
      const list = map.get(slot.day) || [];
      list.push(slot);
      map.set(slot.day, list);
    });
    map.forEach((list, k) => {
      map.set(
        k,
        [...list].sort((a, b) => a.startTime.localeCompare(b.startTime))
      );
    });
    return map;
  }, [scheduleItems]);

  // Calendar grid generation
  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(calCursor.year, calCursor.month, 1);
    const daysInMonth = new Date(calCursor.year, calCursor.month + 1, 0).getDate();
    const startPad = getWeekdayMonZero(firstOfMonth);
    const cells: { dateStr: string | null; dayNum: number | null; weekdayIdx: WeekdayIdx | null }[] = [];

    for (let i = 0; i < startPad; i++) {
      cells.push({ dateStr: null, dayNum: null, weekdayIdx: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(calCursor.year, calCursor.month, d);
      cells.push({
        dateStr: formatIsoDate(calCursor.year, calCursor.month, d),
        dayNum: d,
        weekdayIdx: getWeekdayMonZero(dt),
      });
    }
    return cells;
  }, [calCursor]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    calendarEvents.forEach((ev) => {
      const arr = map.get(ev.date) || [];
      arr.push(ev);
      map.set(ev.date, arr);
    });
    return map;
  }, [calendarEvents]);

  const selectedDateWeekday: WeekdayIdx = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    if (!y || !m || !d) return 0;
    return getWeekdayMonZero(new Date(y, m - 1, d));
  }, [selectedDate]);

  const selectedDateEvents = eventsByDate.get(selectedDate) || [];
  const selectedDateWeeklySlots = groupedByDay.get(selectedDateWeekday) || [];

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    const created: CalendarEvent = {
      id: 'ev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      date: selectedDate,
      time: evTime || undefined,
      title: evTitle.trim(),
      kind: evKind,
      notes: evNotes.trim() || undefined,
      color: evColor,
      done: false,
    };
    onSaveEvents([...calendarEvents, created]);
    setEvTitle('');
    setEvNotes('');
  };

  const toggleEventDone = (id: string) => {
    onSaveEvents(calendarEvents.map((e) => (e.id === id ? { ...e, done: !e.done } : e)));
  };

  const deleteEvent = (id: string) => {
    onSaveEvents(calendarEvents.filter((e) => e.id !== id));
  };

  const shiftMonth = (delta: number) => {
    setCalCursor((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  return (
    <div id="view-schedule" className="card space-y-4">
      {/* Header + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-lg font-extrabold flex items-center gap-2">
            <CalendarIcon size={20} style={{ color: 'var(--subj-accent)' }} />
            <span>რეგულირებადი განრიგი და კალენდარი</span>
          </h2>
          <div className="sub mt-0.5">
            დაგეგმე კვირის ლექციები, მეცადინეობის საათები და საგამოცდო თარიღები
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setMode('timetable')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold min-h-[34px] cursor-pointer transition-colors"
              style={{
                background: mode === 'timetable' ? 'var(--subj-soft)' : 'transparent',
                color: mode === 'timetable' ? 'var(--subj-text)' : 'var(--muted)',
              }}
            >
              კვირის განრიგი
            </button>
            <button
              type="button"
              onClick={() => setMode('calendar')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold min-h-[34px] cursor-pointer transition-colors"
              style={{
                background: mode === 'calendar' ? 'var(--subj-soft)' : 'transparent',
                color: mode === 'calendar' ? 'var(--subj-text)' : 'var(--muted)',
              }}
            >
              თვის კალენდარი
            </button>
          </div>

          {mode === 'timetable' && (
            <button
              type="button"
              onClick={() => openNewSlot(selectedDay)}
              className="ep-btn primary !py-2 !px-3.5 text-xs min-h-[38px] inline-flex items-center gap-1.5"
            >
              <Plus size={15} />
              <span>დამატება</span>
            </button>
          )}
        </div>
      </div>

      {mode === 'timetable' ? (
        <div className="space-y-4">
          {/* Edit / Add Slot Panel */}
          {slotFormOpen && (
            <form
              onSubmit={handleSaveSlot}
              className="rounded-2xl p-4 space-y-3"
              style={{
                background: 'var(--card-2)',
                border: '1px solid var(--subj-accent)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold">
                  {editingSlotId ? 'ჩანაწერის რედაქტირება' : 'ახალი ლექცია / მეცადინეობა'}
                </span>
                <button
                  type="button"
                  onClick={() => setSlotFormOpen(false)}
                  className="ep-btn !p-1.5 min-w-[32px] min-h-[32px]"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <select
                  value={slotDay}
                  onChange={(e) => setSlotDay(Number(e.target.value) as WeekdayIdx)}
                  className="ep-select"
                >
                  {WEEKDAYS.map((w) => (
                    <option key={w.idx} value={w.idx}>
                      {w.full}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1.5">
                  <input
                    type="time"
                    value={slotStart}
                    onChange={(e) => setSlotStart(e.target.value)}
                    className="ep-input flex-1 tabular-nums"
                    required
                  />
                  <span style={{ color: 'var(--muted)' }}>–</span>
                  <input
                    type="time"
                    value={slotEnd}
                    onChange={(e) => setSlotEnd(e.target.value)}
                    className="ep-input flex-1 tabular-nums"
                    required
                  />
                </div>
                <select
                  value={slotKind}
                  onChange={(e) => setSlotKind(e.target.value as ScheduleSlot['kind'])}
                  className="ep-select"
                >
                  {Object.entries(SLOT_KINDS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={slotTitle}
                  onChange={(e) => setSlotTitle(e.target.value)}
                  placeholder="საგანი ან აქტივობა *"
                  required
                  className="ep-input"
                />
                <input
                  type="text"
                  value={slotLecturer}
                  onChange={(e) => setSlotLecturer(e.target.value)}
                  placeholder="ლექტორი (არასავალდებულო)"
                  className="ep-input"
                />
                <input
                  type="text"
                  value={slotLocation}
                  onChange={(e) => setSlotLocation(e.target.value)}
                  placeholder="აუდიტორია / Zoom"
                  className="ep-input"
                />
                <div className="flex items-center gap-1.5 sm:col-span-2">
                  <span className="text-xs font-semibold mr-1" style={{ color: 'var(--muted)' }}>
                    ფერი:
                  </span>
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSlotColor(c)}
                      className="w-6 h-6 rounded-full cursor-pointer transition-transform"
                      style={{
                        background: c,
                        transform: slotColor === c ? 'scale(1.18)' : 'scale(1)',
                        border: slotColor === c ? '2px solid #fff' : '1px solid transparent',
                      }}
                      aria-label={`ფერი ${c}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSlotFormOpen(false)}
                  className="ep-btn"
                >
                  გაუქმება
                </button>
                <button type="submit" className="ep-btn primary">
                  {editingSlotId ? 'განახლება' : 'დამატება განრიგში'}
                </button>
              </div>
            </form>
          )}

          {/* Weekday Tabs */}
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((w) => {
              const count = (groupedByDay.get(w.idx) || []).length;
              const active = selectedDay === w.idx;
              return (
                <button
                  key={w.idx}
                  type="button"
                  onClick={() => setSelectedDay(w.idx)}
                  className="rounded-xl py-2 px-1.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors min-h-[54px]"
                  style={{
                    background: active ? 'var(--subj-soft)' : 'var(--card-2)',
                    color: active ? 'var(--subj-text)' : 'var(--text)',
                    border: `1px solid ${active ? 'var(--subj-accent)' : 'var(--border)'}`,
                  }}
                >
                  <span className="text-xs font-extrabold">{w.short}</span>
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Day Slots + Full Week Overview */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold">
                {WEEKDAYS.find((w) => w.idx === selectedDay)?.full}
              </div>
              <button
                type="button"
                onClick={() => openNewSlot(selectedDay)}
                className="ep-btn !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1"
              >
                <Plus size={13} />
                <span>ამ დღეზე დამატება</span>
              </button>
            </div>

            {(groupedByDay.get(selectedDay) || []).length === 0 ? (
              <div
                className="rounded-xl p-6 text-center text-xs"
                style={{
                  background: 'var(--card-2)',
                  border: '1px dashed var(--border)',
                  color: 'var(--muted)',
                }}
              >
                ამ დღეს ჩანიშნული სესიები არ არის. დააჭირე „ამ დღეზე დამატებას“.
              </div>
            ) : (
              <div className="space-y-2">
                {(groupedByDay.get(selectedDay) || []).map((slot) => (
                  <div
                    key={slot.id}
                    className="rounded-xl p-3 flex flex-wrap items-center justify-between gap-3"
                    style={{
                      background: 'var(--card-2)',
                      border: '1px solid var(--border)',
                      opacity: slot.completed ? 0.72 : 1,
                    }}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleSlotCompleted(slot.id)}
                        aria-label="შესრულებულად მონიშვნა"
                        className="mt-0.5 cursor-pointer bg-transparent border-0 p-0 shrink-0"
                        style={{ color: slot.completed ? 'var(--ok)' : 'var(--muted)' }}
                      >
                        {slot.completed ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                      </button>

                      <span
                        className="w-2.5 h-2.5 rounded-full mt-2 shrink-0"
                        style={{ background: slot.color || 'var(--subj-accent)' }}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums" style={{ color: 'var(--subj-text)' }}>
                          <span className="inline-flex items-center gap-1">
                            <Clock size={12} />
                            {slot.startTime} – {slot.endTime}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{SLOT_KINDS[slot.kind]}</span>
                        </div>
                        <div
                          className={`text-sm font-extrabold mt-0.5 ${
                            slot.completed ? 'line-through' : ''
                          }`}
                        >
                          {slot.title}
                        </div>
                        {(slot.lecturer || slot.location) && (
                          <div className="flex flex-wrap gap-3 text-[11px] mt-1" style={{ color: 'var(--muted)' }}>
                            {slot.lecturer && (
                              <span className="inline-flex items-center gap-1">
                                <User size={11} />
                                {slot.lecturer}
                              </span>
                            )}
                            {slot.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={11} />
                                {slot.location}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditSlot(slot)}
                        title="რედაქტირება"
                        className="ep-btn !p-2 min-w-[34px] min-h-[34px]"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSlot(slot.id)}
                        title="წაშლა"
                        className="ep-btn danger-btn !p-2 min-w-[34px] min-h-[34px]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Monthly Interactive Calendar */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            className="lg:col-span-7 rounded-2xl p-3.5 space-y-3"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="ep-btn !p-2 min-w-[36px] min-h-[36px]"
                aria-label="წინა თვე"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="text-sm sm:text-base font-extrabold tabular-nums">
                {MONTHS_KA[calCursor.month]} {calCursor.year}
              </div>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="ep-btn !p-2 min-w-[36px] min-h-[36px]"
                aria-label="შემდეგი თვე"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
              {WEEKDAYS.map((w) => (
                <div key={w.idx} className="py-1">
                  {w.short}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell.dateStr || !cell.dayNum) {
                  return <div key={`empty-${idx}`} className="min-h-[54px]" />;
                }
                const dayEvents = eventsByDate.get(cell.dateStr) || [];
                const weeklyCount =
                  cell.weekdayIdx !== null ? (groupedByDay.get(cell.weekdayIdx) || []).length : 0;
                const isSelected = cell.dateStr === selectedDate;
                const isToday = cell.dateStr === todayStr;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateStr!)}
                    className="min-h-[56px] rounded-xl p-1.5 flex flex-col items-start justify-between cursor-pointer transition-colors text-left"
                    style={{
                      background: isSelected ? 'var(--subj-soft)' : 'var(--card)',
                      border: `1px solid ${
                        isSelected
                          ? 'var(--subj-accent)'
                          : isToday
                          ? 'var(--ok)'
                          : 'var(--border)'
                      }`,
                    }}
                  >
                    <span
                      className="text-xs font-extrabold tabular-nums"
                      style={{
                        color: isSelected
                          ? 'var(--subj-text)'
                          : isToday
                          ? 'var(--ok)'
                          : 'var(--text)',
                      }}
                    >
                      {cell.dayNum}
                    </span>

                    <div className="flex items-center gap-1 flex-wrap w-full">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <span
                          key={ev.id}
                          className="w-2 h-2 rounded-full"
                          style={{ background: ev.color || 'var(--bad)' }}
                        />
                      ))}
                      {weeklyCount > 0 && (
                        <span className="text-[9px] font-bold ml-auto tabular-nums" style={{ color: 'var(--muted)' }}>
                          {weeklyCount}ლ
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Date Inspector & Event Adder */}
          <div
            className="lg:col-span-5 rounded-2xl p-3.5 space-y-3"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                არჩეული თარიღი · {WEEKDAYS.find((w) => w.idx === selectedDateWeekday)?.full}
              </div>
              <div className="text-base font-extrabold tabular-nums">{selectedDate}</div>
            </div>

            {/* Add Dated Event Form */}
            <form
              onSubmit={handleAddEvent}
              className="rounded-xl p-3 space-y-2"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-extrabold">ახალი თარიღი / გამოცდა / დედლაინი</div>
              <input
                type="text"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="მაგ: ფიზიკის შუალედური *"
                required
                className="ep-input w-full !py-1.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={evKind}
                  onChange={(e) => setEvKind(e.target.value as CalendarEvent['kind'])}
                  className="ep-select !py-1.5 text-xs"
                >
                  {Object.entries(EVENT_KINDS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={evTime}
                  onChange={(e) => setEvTime(e.target.value)}
                  className="ep-input !py-1.5 text-xs tabular-nums"
                />
              </div>
              <input
                type="text"
                value={evNotes}
                onChange={(e) => setEvNotes(e.target.value)}
                placeholder="აუდიტორია ან შენიშვნა..."
                className="ep-input w-full !py-1.5 text-xs"
              />
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-1.5">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEvColor(c)}
                      className="w-5 h-5 rounded-full cursor-pointer"
                      style={{
                        background: c,
                        border: evColor === c ? '2px solid #fff' : 'none',
                      }}
                    />
                  ))}
                </div>
                <button type="submit" className="ep-btn primary !py-1.5 !px-3 text-xs min-h-[34px]">
                  დამატება
                </button>
              </div>
            </form>

            {/* Dated Events for Selected Date */}
            <div className="space-y-1.5">
              <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                დაგეგმილი ღონისძიებები ({selectedDateEvents.length})
              </div>
              {selectedDateEvents.length === 0 ? (
                <div className="text-xs py-2" style={{ color: 'var(--muted)' }}>
                  ამ თარიღზე გამოცდა ან დედლაინი არ არის.
                </div>
              ) : (
                selectedDateEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl p-2.5 flex items-start justify-between gap-2"
                    style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleEventDone(ev.id)}
                        className="mt-0.5 bg-transparent border-0 p-0 cursor-pointer shrink-0"
                        style={{ color: ev.done ? 'var(--ok)' : 'var(--muted)' }}
                      >
                        {ev.done ? <CheckCircle2 size={17} /> : <Circle size={17} />}
                      </button>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold tabular-nums" style={{ color: ev.color }}>
                          {EVENT_KINDS[ev.kind]}
                          {ev.time ? ` · ${ev.time}` : ''}
                        </div>
                        <div className={`text-xs font-bold ${ev.done ? 'line-through opacity-70' : ''}`}>
                          {ev.title}
                        </div>
                        {ev.notes && (
                          <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                            {ev.notes}
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteEvent(ev.id)}
                      className="ep-btn danger-btn !p-1.5 min-w-[28px] min-h-[28px]"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Weekly recurring classes for that weekday */}
            {selectedDateWeeklySlots.length > 0 && (
              <div className="space-y-1.5 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  კვირის რეგულარული განრიგიდან ({selectedDateWeeklySlots.length})
                </div>
                {selectedDateWeeklySlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="rounded-xl px-2.5 py-2 text-xs flex items-center justify-between gap-2"
                    style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                  >
                    <span className="font-semibold truncate">{slot.title}</span>
                    <span className="tabular-nums shrink-0" style={{ color: 'var(--muted)' }}>
                      {slot.startTime}–{slot.endTime}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
