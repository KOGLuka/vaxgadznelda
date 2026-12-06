import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  CheckSquare,
  Clock,
  Droplets,
  Edit3,
  HeartPulse,
  Minus,
  Moon,
  Plus,
  Smile,
  Trash2,
} from 'lucide-react';
import type {
  LifestyleLogEntry,
  TodoCategory,
  TodoItem,
  TodoPriority,
} from '../types';

interface WellnessTodoViewProps {
  todoItems: TodoItem[];
  lifestyleLogs: Record<string, LifestyleLogEntry>;
  onSaveTodos: (next: TodoItem[]) => void;
  onUpdateLifestyleDay: (dateKey: string, entry: LifestyleLogEntry) => void;
}

const PRIORITY_META: Record<TodoPriority, { label: string; color: string }> = {
  high: { label: 'მაღალი', color: 'var(--bad)' },
  medium: { label: 'საშუალო', color: 'var(--warn)' },
  low: { label: 'დაბალი', color: 'var(--ok)' },
};

const CATEGORY_LABELS: Record<TodoCategory, string> = {
  study: 'სწავლა',
  lifestyle: 'ყოფა',
  deadline: 'დედლაინი',
  personal: 'პირადი',
};

const MOOD_LABELS: Record<number, string> = {
  1: 'გადაღლილი',
  2: 'დაბალი',
  3: 'სტაბილური',
  4: 'კარგი',
  5: 'ენერგიული',
};

function toDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const WellnessTodoView: React.FC<WellnessTodoViewProps> = ({
  todoItems,
  lifestyleLogs,
  onSaveTodos,
  onUpdateLifestyleDay,
}) => {
  const todayKey = toDateKey();
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'done'>('all');
  const [filterCategory, setFilterCategory] = useState<'all' | TodoCategory>('all');

  // New To-Do state
  const [titleDraft, setTitleDraft] = useState('');
  const [categoryDraft, setCategoryDraft] = useState<TodoCategory>('study');
  const [priorityDraft, setPriorityDraft] = useState<TodoPriority>('medium');
  const [dueDateDraft, setDueDateDraft] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const todayEntry: LifestyleLogEntry = lifestyleLogs[selectedDate] || {
    date: selectedDate,
    sleepHours: 7.5,
    sleepQuality: 4,
    screenTimeMin: 0,
    screenLimitMin: 360,
    waterGlasses: 4,
    activityMin: 20,
    moodScore: 4,
    note: '',
    updatedAt: new Date().toISOString(),
  };

  const patchDay = (patch: Partial<LifestyleLogEntry>) => {
    onUpdateLifestyleDay(selectedDate, {
      ...todayEntry,
      ...patch,
      date: selectedDate,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = titleDraft.trim();
    if (!clean) return;
    const item: TodoItem = {
      id: `todo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: clean,
      category: categoryDraft,
      priority: priorityDraft,
      dueDate: dueDateDraft || undefined,
      done: false,
      createdAt: new Date().toISOString(),
    };
    onSaveTodos([item, ...todoItems]);
    setTitleDraft('');
    setDueDateDraft('');
  };

  const toggleTodo = (id: string) => {
    onSaveTodos(todoItems.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const deleteTodo = (id: string) => {
    onSaveTodos(todoItems.filter((t) => t.id !== id));
  };

  const commitEdit = (id: string) => {
    const clean = editTitle.trim();
    if (!clean) return;
    onSaveTodos(todoItems.map((t) => (t.id === id ? { ...t, title: clean } : t)));
    setEditingId(null);
    setEditTitle('');
  };

  const filteredTodos = useMemo(() => {
    const rank: Record<TodoPriority, number> = { high: 0, medium: 1, low: 2 };
    return [...todoItems]
      .filter((t) => {
        if (filterStatus === 'active' && t.done) return false;
        if (filterStatus === 'done' && !t.done) return false;
        if (filterCategory !== 'all' && t.category !== filterCategory) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return rank[a.priority] - rank[b.priority];
      });
  }, [todoItems, filterStatus, filterCategory]);

  const todoStats = useMemo(() => {
    const total = todoItems.length;
    const done = todoItems.filter((t) => t.done).length;
    const active = total - done;
    return { total, done, active, pct: total ? Math.round((done / total) * 100) : 0 };
  }, [todoItems]);

  const last7Days = useMemo(() => {
    const list: LifestyleLogEntry[] = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = toDateKey(d);
      const existing = lifestyleLogs[key];
      list.push(
        existing || {
          date: key,
          sleepHours: 0,
          sleepQuality: 3,
          screenTimeMin: 0,
          waterGlasses: 0,
          activityMin: 0,
          moodScore: 3,
          updatedAt: '',
        }
      );
    }
    return list;
  }, [lifestyleLogs]);

  const weeklyAverages = useMemo(() => {
    const logged = last7Days.filter(
      (d) => d.sleepHours > 0 || d.waterGlasses > 0 || d.screenTimeMin > 0 || d.activityMin > 0
    );
    if (logged.length === 0) {
      return { avgSleep: 0, avgWater: 0, avgScreenH: 0, wellnessScore: 0 };
    }
    const avgSleep =
      logged.reduce((s, d) => s + (d.sleepHours || 0), 0) / logged.length;
    const avgWater =
      logged.reduce((s, d) => s + (d.waterGlasses || 0), 0) / logged.length;
    const avgScreenMin =
      logged.reduce((s, d) => s + (d.screenTimeMin || 0), 0) / logged.length;
    const sleepPts = Math.min(35, (avgSleep / 8) * 35);
    const waterPts = Math.min(25, (avgWater / 8) * 25);
    const actPts = Math.min(
      20,
      (logged.reduce((s, d) => s + (d.activityMin || 0), 0) / logged.length / 30) * 20
    );
    const screenPts = avgScreenMin <= 360 ? 20 : Math.max(4, 20 - (avgScreenMin - 360) / 30);
    return {
      avgSleep: Number(avgSleep.toFixed(1)),
      avgWater: Number(avgWater.toFixed(1)),
      avgScreenH: Number((avgScreenMin / 60).toFixed(1)),
      wellnessScore: Math.round(sleepPts + waterPts + actPts + screenPts),
    };
  }, [last7Days]);

  const screenHoursStr = `${Math.floor((todayEntry.screenTimeMin || 0) / 60)}სთ ${
    (todayEntry.screenTimeMin || 0) % 60
  }წთ`;
  const screenLimit = todayEntry.screenLimitMin || 360;
  const screenRatioPct = Math.min(
    100,
    Math.round(((todayEntry.screenTimeMin || 0) / screenLimit) * 100)
  );
  const screenOverLimit = (todayEntry.screenTimeMin || 0) > screenLimit;

  return (
    <div id="view-wellness" className="space-y-4">
      {/* Header Banner */}
      <div
        className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <div>
          <div
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--subj-text)' }}
          >
            პერსონალური დღის რეჟიმი
          </div>
          <h2 className="m-0 text-lg sm:text-xl font-extrabold font-serif-official flex items-center gap-2">
            <HeartPulse size={20} style={{ color: 'var(--subj-accent)' }} />
            <span>To-Do სია და ყოფაცხოვრების მოვლა</span>
          </h2>
          <p className="m-0 text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
            ყოველდღიური დავალებების დაგეგმვა, ძილის ხარისხი, სქრინ-თაიმის კონტროლი, წყლისა და ფიზიკური ბალანსის მონიტორინგი.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <div
            className="px-3 py-2 rounded-lg text-xs tabular-nums"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <div className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
              კვირის ბალანსი
            </div>
            <div className="text-base font-extrabold" style={{ color: 'var(--subj-text)' }}>
              {weeklyAverages.wellnessScore} / 100
            </div>
          </div>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value || todayKey)}
            className="ep-input !py-2 !px-2.5 text-xs min-h-[38px]"
          />
        </div>
      </div>

      {/* Main Split Grid: To-Do List | Daily Lifestyle Wellness */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: To-Do List Manager */}
        <section
          className="xl:col-span-5 rounded-xl p-4 space-y-3"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 text-sm sm:text-base font-extrabold flex items-center gap-1.5 font-serif-official">
              <CheckSquare size={16} style={{ color: 'var(--subj-accent)' }} />
              <span>To-Do დავალებები</span>
            </h3>
            <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
              {todoStats.done}/{todoStats.total} ({todoStats.pct}%)
            </span>
          </div>

          <form onSubmit={handleAddTodo} className="space-y-2 p-3 rounded-lg" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              placeholder="ახალი დავალება (მაგ: ფიზიკის კონსპექტის გამეორება)..."
              className="ep-input w-full !py-2 text-xs sm:text-sm"
            />
            <div className="grid grid-cols-3 gap-1.5">
              <select
                value={categoryDraft}
                onChange={(e) => setCategoryDraft(e.target.value as TodoCategory)}
                className="ep-select !py-1.5 text-xs"
              >
                <option value="study">სწავლა</option>
                <option value="deadline">დედლაინი</option>
                <option value="life">ყოფა</option>
                <option value="personal">პირადი</option>
              </select>
              <select
                value={priorityDraft}
                onChange={(e) => setPriorityDraft(e.target.value as TodoPriority)}
                className="ep-select !py-1.5 text-xs"
              >
                <option value="high">მაღალი</option>
                <option value="medium">საშუალო</option>
                <option value="low">დაბალი</option>
              </select>
              <input
                type="date"
                value={dueDateDraft}
                onChange={(e) => setDueDateDraft(e.target.value)}
                title="ვადა"
                className="ep-input !py-1.5 !px-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={!titleDraft.trim()}
              className="ep-btn primary w-full !py-2 text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Plus size={14} />
              <span>დავალების დამატება</span>
            </button>
          </form>

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg" style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}>
              {(['all', 'active', 'done'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className="px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer border-0"
                  style={{
                    background: filterStatus === st ? 'var(--subj-soft)' : 'transparent',
                    color: filterStatus === st ? 'var(--subj-text)' : 'var(--muted)',
                  }}
                >
                  {st === 'all' ? 'ყველა' : st === 'active' ? 'აქტიური' : 'დასრულებული'}
                </button>
              ))}
            </div>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value as 'all' | TodoCategory)}
              className="ep-select !py-1 !px-2 text-[11px] min-h-[28px]"
            >
              <option value="all">ყველა კატეგორია</option>
              <option value="study">სწავლა</option>
              <option value="deadline">დედლაინი</option>
              <option value="life">ყოფა</option>
              <option value="personal">პირადი</option>
            </select>
          </div>

          {filteredTodos.length === 0 ? (
            <div
              className="rounded-lg p-6 text-center text-xs"
              style={{ background: 'var(--card-2)', border: '1px dashed var(--border)', color: 'var(--muted)' }}
            >
              ამ ფილტრით დავალებები არ არის. დაამატე პირველი ამოცანა ზემოთ.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[460px] overflow-y-auto nice-scroll pr-1">
              {filteredTodos.map((item) => {
                const pri = PRIORITY_META[item.priority];
                const isEditing = editingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-lg p-2.5 flex items-start gap-2.5"
                    style={{
                      background: 'var(--card-2)',
                      border: '1px solid var(--border)',
                      opacity: item.done ? 0.65 : 1,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleTodo(item.id)}
                      aria-label={item.done ? 'აღდგენა' : 'დასრულება'}
                      className="w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5 cursor-pointer"
                      style={{
                        background: item.done ? 'var(--ok)' : 'transparent',
                        border: `1.5px solid ${item.done ? 'var(--ok)' : 'var(--border)'}`,
                        color: '#fff',
                      }}
                    >
                      {item.done && <Check size={12} />}
                    </button>

                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitEdit(item.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            className="ep-input flex-1 !py-1 text-xs"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => commitEdit(item.id)}
                            className="ep-btn primary !py-1 !px-2 text-[11px]"
                          >
                            შენახვა
                          </button>
                        </div>
                      ) : (
                        <>
                          <div
                            className={`text-xs sm:text-sm font-bold break-words ${
                              item.done ? 'line-through' : ''
                            }`}
                          >
                            {item.title}
                          </div>
                          <div
                            className="flex flex-wrap items-center gap-2 text-[11px] mt-1 tabular-nums"
                            style={{ color: 'var(--muted)' }}
                          >
                            <span style={{ color: pri.color }} className="font-bold">
                              {pri.label}
                            </span>
                            <span>·</span>
                            <span>{CATEGORY_LABELS[item.category]}</span>
                            {item.dueDate && (
                              <>
                                <span>·</span>
                                <span>ვადა: {item.dueDate}</span>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditTitle(item.title);
                          }}
                          title="რედაქტირება"
                          className="ep-btn !p-1.5 min-w-[28px] min-h-[28px]"
                        >
                          <Edit3 size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTodo(item.id)}
                          title="წაშლა"
                          className="ep-btn danger-btn !p-1.5 min-w-[28px] min-h-[28px]"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Daily Lifestyle & Wellness Care */}
        <section className="xl:col-span-7 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* 1. Sleep Card */}
            <div
              className="rounded-xl p-4 space-y-3"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-extrabold text-sm">
                  <Moon size={16} style={{ color: 'var(--subj-accent)' }} />
                  <span>ძილის რეჟიმი</span>
                </div>
                <span className="text-base font-extrabold tabular-nums" style={{ color: 'var(--subj-text)' }}>
                  {todayEntry.sleepHours} სთ
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={14}
                step={0.5}
                value={todayEntry.sleepHours}
                onChange={(e) => patchDay({ sleepHours: Number(e.target.value) })}
                className="w-full accent-[var(--subj-accent)]"
              />

              <div className="flex items-center justify-between gap-2 text-xs">
                <span style={{ color: 'var(--muted)' }}>ძილის ხარისხი (1–5)</span>
                <div className="flex items-center gap-1">
                  {([1, 2, 3, 4, 5] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => patchDay({ sleepQuality: q })}
                      className="w-7 h-7 rounded text-xs font-extrabold tabular-nums cursor-pointer"
                      style={{
                        background:
                          todayEntry.sleepQuality === q ? 'var(--subj-accent)' : 'var(--card-2)',
                        color: todayEntry.sleepQuality === q ? '#fff' : 'var(--text)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 2. Screen Time Card */}
            <div
              className="rounded-xl p-4 space-y-3"
              style={{
                background: 'var(--card)',
                border: `1px solid ${screenOverLimit ? 'var(--bad)' : 'var(--border)'}`,
              }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-extrabold text-sm">
                  <Clock size={16} style={{ color: screenOverLimit ? 'var(--bad)' : 'var(--subj-accent)' }} />
                  <span>სქრინ თაიმი (ეკრანი)</span>
                </div>
                <span
                  className="text-sm font-extrabold tabular-nums"
                  style={{ color: screenOverLimit ? 'var(--bad)' : 'var(--subj-text)' }}
                >
                  {screenHoursStr}
                </span>
              </div>

              <div className="h-2 rounded overflow-hidden" style={{ background: 'var(--card-2)' }}>
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${screenRatioPct}%`,
                    background: screenOverLimit ? 'var(--bad)' : 'var(--subj-accent)',
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="block text-[10px] mb-1" style={{ color: 'var(--muted)' }}>
                    სულ წუთები (ავტო + ხელით)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1440}
                    value={todayEntry.screenTimeMin}
                    onChange={(e) => patchDay({ screenTimeMin: Math.max(0, Number(e.target.value) || 0) })}
                    className="ep-input w-full !py-1.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] mb-1" style={{ color: 'var(--muted)' }}>
                    დღიური ლიმიტი (წთ)
                  </label>
                  <input
                    type="number"
                    min={60}
                    max={960}
                    step={30}
                    value={screenLimit}
                    onChange={(e) =>
                      patchDay({ screenLimitMin: Math.max(60, Number(e.target.value) || 360) })
                    }
                    className="ep-input w-full !py-1.5 text-xs tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* 3. Water Intake Card */}
            <div
              className="rounded-xl p-4 space-y-3"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-extrabold text-sm">
                  <Droplets size={16} style={{ color: 'var(--subj-accent)' }} />
                  <span>წყლის ბალანსი</span>
                </div>
                <span className="text-sm font-extrabold tabular-nums" style={{ color: 'var(--subj-text)' }}>
                  {todayEntry.waterGlasses} / 8 ჭიქა ({Math.round((todayEntry.waterGlasses * 250) / 100) / 10} ლ)
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="grid grid-cols-8 gap-1 flex-1">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => patchDay({ waterGlasses: idx + 1 })}
                      aria-label={`${idx + 1} ჭიქა`}
                      className="h-6 rounded cursor-pointer border-0"
                      style={{
                        background:
                          idx < todayEntry.waterGlasses ? 'var(--subj-accent)' : 'var(--card-2)',
                        border: '1px solid var(--border)',
                      }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      patchDay({ waterGlasses: Math.max(0, todayEntry.waterGlasses - 1) })
                    }
                    className="ep-btn !p-1.5 min-w-[30px] min-h-[30px]"
                    aria-label="ჭიქის გამოკლება"
                  >
                    <Minus size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchDay({ waterGlasses: Math.min(20, todayEntry.waterGlasses + 1) })
                    }
                    className="ep-btn primary !p-1.5 min-w-[30px] min-h-[30px]"
                    aria-label="ჭიქის დამატება"
                  >
                    <Plus size={13} />
                  </button>
                </div>
              </div>
            </div>

            {/* 4. Activity & Mood Card */}
            <div
              className="rounded-xl p-4 space-y-3"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-extrabold text-sm">
                  <Activity size={16} style={{ color: 'var(--ok)' }} />
                  <span>მოძრაობა და განწყობა</span>
                </div>
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {MOOD_LABELS[todayEntry.moodScore] || 'სტაბილური'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span style={{ color: 'var(--muted)' }}>ფიზიკური აქტივობა (წთ)</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={todayEntry.activityMin}
                    onChange={(e) => patchDay({ activityMin: Math.max(0, Number(e.target.value) || 0) })}
                    className="ep-input w-20 !py-1 text-xs tabular-nums text-right"
                  />
                  <button
                    type="button"
                    onClick={() => patchDay({ activityMin: (todayEntry.activityMin || 0) + 15 })}
                    className="ep-btn !py-1 !px-2 text-[11px]"
                  >
                    +15წთ
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                  <Smile size={13} />
                  <span>ენერგია (1–5)</span>
                </span>
                <div className="flex items-center gap-1">
                  {([1, 2, 3, 4, 5] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => patchDay({ moodScore: m })}
                      className="w-7 h-7 rounded text-xs font-extrabold tabular-nums cursor-pointer"
                      style={{
                        background: todayEntry.moodScore === m ? 'var(--ok)' : 'var(--card-2)',
                        color: todayEntry.moodScore === m ? '#fff' : 'var(--text)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Daily Note */}
          <div
            className="rounded-xl p-3.5 space-y-1.5"
            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
          >
            <label className="text-xs font-bold block" style={{ color: 'var(--muted)' }}>
              დღის შენიშვნა ({selectedDate})
            </label>
            <input
              type="text"
              value={todayEntry.note || ''}
              onChange={(e) => patchDay({ note: e.target.value })}
              placeholder="მაგ: დილის გასეირნება, ყავის შეზღუდვა, თვალების შესვენება ყოველ 45 წუთში..."
              className="ep-input w-full !py-2 text-xs"
            />
          </div>

          {/* 7-Day Institutional Log Table */}
          <div
            className="rounded-xl p-4 space-y-2.5"
            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="m-0 text-sm font-extrabold font-serif-official">
                ბოლო 7 დღის ანგარიში
              </h3>
              <div className="text-[11px] font-bold tabular-nums flex gap-3" style={{ color: 'var(--muted)' }}>
                <span>საშ. ძილი: {weeklyAverages.avgSleep} სთ</span>
                <span>საშ. წყალი: {weeklyAverages.avgWater} ჭიქა</span>
                <span>საშ. ეკრანი: {weeklyAverages.avgScreenH} სთ</span>
              </div>
            </div>

            <div className="overflow-x-auto nice-scroll">
              <table className="w-full text-xs border-collapse tabular-nums">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--muted)' }}>
                    <th className="text-left py-2 pr-3 font-bold">თარიღი</th>
                    <th className="text-right py-2 px-2 font-bold">ძილი</th>
                    <th className="text-right py-2 px-2 font-bold">სქრინ თაიმი</th>
                    <th className="text-right py-2 px-2 font-bold">წყალი</th>
                    <th className="text-right py-2 px-2 font-bold">აქტივობა</th>
                    <th className="text-right py-2 pl-2 font-bold">განწყობა</th>
                  </tr>
                </thead>
                <tbody>
                  {last7Days.map((row) => (
                    <tr
                      key={row.date}
                      onClick={() => setSelectedDate(row.date)}
                      className="cursor-pointer hover:bg-[var(--card-2)]"
                      style={{
                        borderBottom: '1px solid var(--border)',
                        background: row.date === selectedDate ? 'var(--subj-soft)' : undefined,
                      }}
                    >
                      <td className="py-2 pr-3 font-bold">
                        {row.date === todayKey ? `${row.date} (დღეს)` : row.date}
                      </td>
                      <td className="py-2 px-2 text-right">{row.sleepHours || '—'} სთ</td>
                      <td className="py-2 px-2 text-right">
                        {row.screenTimeMin
                          ? `${Math.floor(row.screenTimeMin / 60)}სთ ${row.screenTimeMin % 60}წთ`
                          : '—'}
                      </td>
                      <td className="py-2 px-2 text-right">{row.waterGlasses || '—'}</td>
                      <td className="py-2 px-2 text-right">{row.activityMin ? `${row.activityMin} წთ` : '—'}</td>
                      <td className="py-2 pl-2 text-right">{row.updatedAt ? `${row.moodScore}/5` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
