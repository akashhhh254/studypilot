import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  Button,
  ConfirmDialog,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
} from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import type { CalendarEvent, CalendarEventType } from '../types/models';
import { addDays, formatLocalDate, formatReadableDate } from '../utils/date';

interface MergedCalendarItem {
  id: string;
  date: string;
  title: string;
  timeLabel: string;
  kind: CalendarEventType;
  subtitle: string;
  rawEvent?: CalendarEvent;
}

const KIND_STYLE: Record<CalendarEventType, string> = {
  exam: 'border-rose-200 bg-rose-50 text-rose-800',
  assignment: 'border-amber-200 bg-amber-50 text-amber-800',
  study: 'border-blue-200 bg-blue-50 text-blue-800',
  revision: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  custom: 'border-neutral-200 bg-neutral-100 text-neutral-800',
};

export function CalendarPage() {
  const { subjects, tasks, studySessions, events, addEvent, updateEvent, deleteEvent, addToast } =
    useStudyPilot();

  const today = formatLocalDate();
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [cursorDate, setCursorDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(today);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CalendarEvent | null>(null);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [type, setType] = useState<CalendarEventType>('custom');
  const [subjectId, setSubjectId] = useState('');
  const [description, setDescription] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState(30);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const mergedItems = useMemo(() => {
    const list: MergedCalendarItem[] = [];

    subjects.forEach((s) => {
      if (s.examDate) {
        list.push({
          id: `exam-${s.id}`,
          date: s.examDate,
          title: `Exam: ${s.name}`,
          timeLabel: 'All day',
          kind: 'exam',
          subtitle: s.code || 'Subject Exam',
        });
      }
    });

    tasks.forEach((t) => {
      const subj = t.subjectId ? subjectMap.get(t.subjectId) : undefined;
      list.push({
        id: `task-${t.id}`,
        date: t.dueDate,
        title: `Due: ${t.title}`,
        timeLabel: t.status === 'completed' ? 'Completed' : 'Deadline',
        kind: 'assignment',
        subtitle: subj ? subj.name : 'Assignment',
      });
    });

    studySessions
      .filter((s) => s.sessionType !== 'break')
      .forEach((s) => {
        const subj = s.subjectId ? subjectMap.get(s.subjectId) : undefined;
        list.push({
          id: `sess-${s.id}`,
          date: s.date,
          title: s.title,
          timeLabel: `${s.startTime} (${s.durationMinutes}m)`,
          kind: s.sessionType === 'revision' ? 'revision' : 'study',
          subtitle: subj ? subj.name : 'Study Session',
        });
      });

    events.forEach((e) => {
      const subj = e.subjectId ? subjectMap.get(e.subjectId) : undefined;
      list.push({
        id: e.id,
        date: e.date,
        title: e.title,
        timeLabel: `${e.startTime}–${e.endTime}`,
        kind: e.type,
        subtitle: subj ? subj.name : 'Event / Reminder',
        rawEvent: e,
      });
    });

    return list;
  }, [subjects, tasks, studySessions, events, subjectMap]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, MergedCalendarItem[]>();
    for (const item of mergedItems) {
      const arr = map.get(item.date) ?? [];
      arr.push(item);
      map.set(item.date, arr);
    }
    return map;
  }, [mergedItems]);

  const monthCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string; dayNum: number; inMonth: boolean }> = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const dt = new Date(year, month, -i);
      cells.push({ dateStr: formatLocalDate(dt), dayNum: dt.getDate(), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      cells.push({ dateStr: formatLocalDate(dt), dayNum: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1];
      const nextStr = addDays(last.dateStr, 1);
      const dayNum = Number(nextStr.split('-')[2]);
      cells.push({ dateStr: nextStr, dayNum, inMonth: false });
    }
    return cells;
  }, [cursorDate]);

  const weekDates = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const base = new Date(y, (m || 1) - 1, d || 1);
    const sun = new Date(base);
    sun.setDate(base.getDate() - base.getDay());
    return Array.from({ length: 7 }, (_, i) => formatLocalDate(new Date(sun.getFullYear(), sun.getMonth(), sun.getDate() + i)));
  }, [selectedDate]);

  const selectedItems = itemsByDate.get(selectedDate) ?? [];

  const openCreate = (presetDate = selectedDate) => {
    setEditingEvent(null);
    setTitle('');
    setDate(presetDate);
    setStartTime('09:00');
    setEndTime('10:00');
    setType('custom');
    setSubjectId('');
    setDescription('');
    setReminderMinutes(30);
    setModalOpen(true);
  };

  const openEdit = (evt: CalendarEvent) => {
    setEditingEvent(evt);
    setTitle(evt.title);
    setDate(evt.date);
    setStartTime(evt.startTime);
    setEndTime(evt.endTime);
    setType(evt.type);
    setSubjectId(evt.subjectId || '');
    setDescription(evt.description || '');
    setReminderMinutes(evt.reminderMinutes ?? 30);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingEvent) {
      await updateEvent({
        ...editingEvent,
        title,
        date,
        startTime,
        endTime,
        type,
        subjectId,
        description,
        reminderMinutes,
      });
      addToast({ type: 'success', title: 'Event updated' });
    } else {
      await addEvent({
        title,
        date,
        startTime,
        endTime,
        type,
        subjectId,
        description,
        reminderMinutes,
      });
      addToast({ type: 'success', title: 'Event added to calendar' });
    }
    setModalOpen(false);
  };

  const shiftPeriod = (dir: -1 | 1) => {
    if (viewMode === 'month') {
      setCursorDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + dir, 1));
    } else {
      setSelectedDate((prev) => addDays(prev, dir * 7));
    }
  };

  return (
    <AppShell
      title="Academic Calendar"
      subtitle="Unified monthly and weekly schedule for exams, assignments, study blocks, and reminders."
      actions={
        <Button onClick={() => openCreate(selectedDate)}>
          <Plus className="h-4 w-4" />
          Add Event / Reminder
        </Button>
      }
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftPeriod(-1)}
            aria-label="Previous period"
            className="rounded-lg border border-neutral-200 bg-white p-2 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="min-w-44 text-center font-display text-base font-semibold text-neutral-950">
            {viewMode === 'month'
              ? cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
              : `Week of ${formatReadableDate(weekDates[0])}`}
          </h2>
          <button
            type="button"
            onClick={() => shiftPeriod(1)}
            aria-label="Next period"
            className="rounded-lg border border-neutral-200 bg-white p-2 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setSelectedDate(today);
              const d = new Date();
              setCursorDate(new Date(d.getFullYear(), d.getMonth(), 1));
            }}
          >
            Today
          </Button>
        </div>

        <div className="inline-flex rounded-lg border border-neutral-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('month')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === 'month' ? 'bg-blue-600 text-white' : 'text-neutral-600'
            }`}
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => setViewMode('week')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === 'week' ? 'bg-blue-600 text-white' : 'text-neutral-600'
            }`}
          >
            Week
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {viewMode === 'month' ? (
            <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
              <div className="grid grid-cols-7 border-b border-neutral-200 bg-neutral-50 text-center text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-2">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-neutral-100">
                {monthCells.map((cell) => {
                  const dayItems = itemsByDate.get(cell.dateStr) ?? [];
                  const isToday = cell.dateStr === today;
                  const isSelected = cell.dateStr === selectedDate;
                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateStr)}
                      className={`min-h-24 p-2 text-left align-top transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/50'
                          : cell.inMonth
                            ? 'bg-white hover:bg-neutral-50'
                            : 'bg-neutral-50/50 text-neutral-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs tabular-nums ${
                            isToday
                              ? 'bg-blue-600 font-bold text-white'
                              : isSelected
                                ? 'font-bold text-blue-700'
                                : 'text-neutral-700'
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                        {dayItems.length > 0 && (
                          <span className="font-mono text-[10px] text-neutral-400 tabular-nums">
                            {dayItems.length}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 space-y-1">
                        {dayItems.slice(0, 2).map((item) => (
                          <div
                            key={item.id}
                            className={`truncate rounded border px-1.5 py-0.5 text-[10px] font-medium ${KIND_STYLE[item.kind]}`}
                          >
                            {item.title}
                          </div>
                        ))}
                        {dayItems.length > 2 && (
                          <p className="text-[10px] text-neutral-400">+{dayItems.length - 2} more</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
              {weekDates.map((dStr) => {
                const dayItems = itemsByDate.get(dStr) ?? [];
                return (
                  <div
                    key={dStr}
                    onClick={() => setSelectedDate(dStr)}
                    className={`p-4 cursor-pointer ${
                      dStr === selectedDate ? 'bg-blue-50/40' : 'hover:bg-neutral-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-neutral-950">
                        {dStr === today ? `Today · ${formatReadableDate(dStr)}` : formatReadableDate(dStr)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openCreate(dStr);
                        }}
                        className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                    {dayItems.length === 0 ? (
                      <p className="mt-2 text-xs text-neutral-400">No items scheduled.</p>
                    ) : (
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {dayItems.map((item) => (
                          <div
                            key={item.id}
                            className={`rounded-lg border px-3 py-2 text-xs ${KIND_STYLE[item.kind]}`}
                          >
                            <p className="font-semibold truncate">{item.title}</p>
                            <p className="mt-0.5 opacity-80">
                              {item.timeLabel} · {item.subtitle}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Day Agenda */}
        <aside className="rounded-xl border border-neutral-200 bg-white p-5 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5">
            <div>
              <h3 className="font-display text-base font-semibold text-neutral-950">
                {selectedDate === today ? 'Today' : formatReadableDate(selectedDate)}
              </h3>
              <p className="text-xs text-neutral-500">
                {selectedItems.length} scheduled {selectedItems.length === 1 ? 'item' : 'items'}
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => openCreate(selectedDate)}>
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </div>

          <div className="mt-4 space-y-3">
            {selectedItems.length === 0 ? (
              <div className="py-8 text-center">
                <CalendarIcon className="mx-auto h-6 w-6 text-neutral-300" />
                <p className="mt-2 text-xs text-neutral-500">Nothing scheduled for this day.</p>
              </div>
            ) : (
              selectedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-neutral-200 p-3"
                >
                  <div className="min-w-0">
                    <span
                      className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${KIND_STYLE[item.kind]}`}
                    >
                      {item.kind}
                    </span>
                    <p className="mt-1.5 text-sm font-medium text-neutral-950">{item.title}</p>
                    <p className="text-xs text-neutral-500">
                      {item.timeLabel} · {item.subtitle}
                    </p>
                  </div>

                  {item.rawEvent && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(item.rawEvent!)}
                        aria-label="Edit event"
                        className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item.rawEvent!)}
                        aria-label="Delete event"
                        className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? 'Edit Calendar Event' : 'Add Calendar Event'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={LABEL_CLASS}>Event title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Physics Lab Viva / Mock Test"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Event type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CalendarEventType)}
                className={INPUT_CLASS}
              >
                <option value="custom">Custom / Reminder</option>
                <option value="exam">Exam</option>
                <option value="assignment">Assignment</option>
                <option value="study">Study Session</option>
                <option value="revision">Revision</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Subject (optional)</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Start time</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>End time</label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Notes (optional)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Room number, syllabus scope, or reminder notes"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingEvent ? 'Save Changes' : 'Add Event'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Event"
        message={`Remove "${deleteTarget?.title}" from your calendar?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteEvent(deleteTarget.id);
          addToast({ type: 'info', title: 'Event deleted' });
        }}
      />
    </AppShell>
  );
}
