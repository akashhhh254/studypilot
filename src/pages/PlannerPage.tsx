import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Circle,
  Coffee,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
  SUBJECT_COLOR_CLASSES,
} from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import { generateSmartStudyPlan } from '../services/plannerEngine';
import type {
  PreferredTimeSlot,
  StudySession,
  StudySessionType,
  UnscheduledTopicNotice,
} from '../types/models';
import { addDays, formatLocalDate, formatReadableDate } from '../utils/date';

export function PlannerPage() {
  const {
    user,
    profile,
    subjects,
    topics,
    studySessions,
    applyGeneratedSchedule,
    addStudySession,
    updateStudySession,
    toggleStudySessionComplete,
    deleteStudySession,
    addToast,
  } = useStudyPilot();

  const today = formatLocalDate();
  const [dailyHours, setDailyHours] = useState(profile?.dailyStudyHours ?? 3);
  const [preferredTimeSlot, setPreferredTimeSlot] = useState<PreferredTimeSlot>(
    profile?.preferredTimeSlot ?? 'evening'
  );
  const [horizonDays, setHorizonDays] = useState(7);
  const [includeBreaks, setIncludeBreaks] = useState(true);
  const [includeRevisions, setIncludeRevisions] = useState(true);
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('all');
  const [viewFilter, setViewFilter] = useState<'today' | 'week' | 'all'>('week');
  const [unscheduled, setUnscheduled] = useState<UnscheduledTopicNotice[]>([]);
  const [generating, setGenerating] = useState(false);

  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudySession | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formSubjectId, setFormSubjectId] = useState('');
  const [formDate, setFormDate] = useState(today);
  const [formStartTime, setFormStartTime] = useState('18:00');
  const [formDuration, setFormDuration] = useState(45);
  const [formType, setFormType] = useState<StudySessionType>('study');

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const handleGenerate = async () => {
    if (!user) return;
    setGenerating(true);
    try {
      const result = generateSmartStudyPlan({
        userId: user.uid,
        subjects,
        topics,
        existingSessions: studySessions,
        dailyHours,
        preferredTimeSlot,
        startDate: today,
        horizonDays,
        subjectFilterIds: selectedSubjectFilter === 'all' ? undefined : [selectedSubjectFilter],
        includeBreaks,
        includeRevisions,
      });

      await applyGeneratedSchedule(result.generatedSessions, today);
      setUnscheduled(result.unscheduled);

      const studyCount = result.generatedSessions.filter((s) => s.sessionType !== 'break').length;
      addToast({
        type: 'success',
        title: `Scheduled ${studyCount} study blocks across ${result.daysUsed} days`,
        description:
          result.unscheduled.length > 0
            ? `${result.unscheduled.length} topic(s) could not fit within current limits.`
            : undefined,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Schedule generation failed',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setGenerating(false);
    }
  };

  const visibleSessions = useMemo(() => {
    const weekEnd = addDays(today, 6);
    return [...studySessions]
      .filter((s) => {
        if (viewFilter === 'today') return s.date === today;
        if (viewFilter === 'week') return s.date >= today && s.date <= weekEnd;
        return true;
      })
      .sort((a, b) => (a.date !== b.date ? a.date.localeCompare(b.date) : a.startTime.localeCompare(b.startTime)));
  }, [studySessions, viewFilter, today]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, StudySession[]>();
    for (const s of visibleSessions) {
      const arr = map.get(s.date) ?? [];
      arr.push(s);
      map.set(s.date, arr);
    }
    return Array.from(map.entries());
  }, [visibleSessions]);

  const openAddManual = () => {
    setEditingSession(null);
    setFormTitle('');
    setFormSubjectId(subjects[0]?.id || '');
    setFormDate(today);
    setFormStartTime('18:00');
    setFormDuration(45);
    setFormType('study');
    setSessionModalOpen(true);
  };

  const openEditSession = (sess: StudySession) => {
    setEditingSession(sess);
    setFormTitle(sess.title);
    setFormSubjectId(sess.subjectId || '');
    setFormDate(sess.date);
    setFormStartTime(sess.startTime);
    setFormDuration(sess.durationMinutes);
    setFormType(sess.sessionType);
    setSessionModalOpen(true);
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    if (editingSession) {
      await updateStudySession({
        ...editingSession,
        title: formTitle,
        subjectId: formSubjectId,
        date: formDate,
        startTime: formStartTime,
        durationMinutes: formDuration,
        sessionType: formType,
        isManual: true,
      });
      addToast({ type: 'success', title: 'Session updated' });
    } else {
      await addStudySession({
        title: formTitle,
        subjectId: formSubjectId,
        date: formDate,
        startTime: formStartTime,
        durationMinutes: formDuration,
        sessionType: formType,
        status: 'scheduled',
        isManual: true,
      });
      addToast({ type: 'success', title: 'Manual session added' });
    }
    setSessionModalOpen(false);
  };

  return (
    <AppShell
      title="Smart Study Planner"
      subtitle="Generate non-overlapping study blocks prioritized by exam dates, topic difficulty, and revision cycles."
      actions={
        <Button variant="secondary" onClick={openAddManual}>
          <Plus className="h-4 w-4" />
          Add Manual Block
        </Button>
      }
    >
      {/* Configuration Card */}
      <div className="rounded-xl border border-neutral-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className={LABEL_CLASS}>Daily study hours</label>
            <input
              type="number"
              min={0.5}
              max={16}
              step={0.5}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value) || 3)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Preferred slot</label>
            <select
              value={preferredTimeSlot}
              onChange={(e) => setPreferredTimeSlot(e.target.value as PreferredTimeSlot)}
              className={INPUT_CLASS}
            >
              <option value="morning">Morning (08:00)</option>
              <option value="afternoon">Afternoon (13:30)</option>
              <option value="evening">Evening (18:00)</option>
              <option value="flexible">Flexible (10:00)</option>
            </select>
          </div>

          <div>
            <label className={LABEL_CLASS}>Planning horizon</label>
            <select
              value={horizonDays}
              onChange={(e) => setHorizonDays(Number(e.target.value))}
              className={INPUT_CLASS}
            >
              <option value={3}>Next 3 days</option>
              <option value={7}>Next 7 days</option>
              <option value={14}>Next 14 days</option>
              <option value={30}>Next 30 days</option>
            </select>
          </div>

          <div>
            <label className={LABEL_CLASS}>Subject focus</label>
            <select
              value={selectedSubjectFilter}
              onChange={(e) => setSelectedSubjectFilter(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="all">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <Button onClick={handleGenerate} disabled={generating || topics.length === 0} className="w-full">
              <RefreshCw className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
              {generating ? 'Generating...' : 'Generate Plan'}
            </Button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-neutral-100 pt-3.5 text-xs text-neutral-700">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeBreaks}
              onChange={(e) => setIncludeBreaks(e.target.checked)}
              className="h-4 w-4 rounded border-neutral-300 text-blue-600"
            />
            Insert 10-minute recall breaks after 50+ min sessions
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeRevisions}
              onChange={(e) => setIncludeRevisions(e.target.checked)}
              className="h-4 w-4 rounded border-neutral-300 text-blue-600"
            />
            Include topics marked for revision
          </label>
        </div>
      </div>

      {unscheduled.length > 0 && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            {unscheduled.length} topic(s) could not fit in the current window
          </div>
          <ul className="mt-2 space-y-1 text-xs text-amber-800">
            {unscheduled.map((u) => (
              <li key={u.topicId}>
                <strong>{u.title}</strong> ({u.estimatedMinutes} min remaining) — {u.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* View Switcher */}
      <div className="mt-6 flex items-center justify-between">
        <div className="inline-flex rounded-lg border border-neutral-200 bg-white p-1">
          {(['today', 'week', 'all'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setViewFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                viewFilter === tab ? 'bg-blue-600 text-white' : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              {tab === 'today' ? 'Today' : tab === 'week' ? 'Next 7 Days' : 'All Sessions'}
            </button>
          ))}
        </div>
        <span className="text-xs text-neutral-500 tabular-nums">
          {visibleSessions.filter((s) => s.sessionType !== 'break').length} sessions shown
        </span>
      </div>

      <div className="mt-4">
        {groupedByDate.length === 0 ? (
          <EmptyState
            icon={<CalendarClock className="h-5 w-5" />}
            title="No study sessions scheduled"
            description={
              topics.length === 0
                ? 'Add topics in Syllabus Manager first, then click Generate Plan above.'
                : 'Click Generate Plan above to populate your study timetable or add a manual session.'
            }
            action={
              topics.length === 0 ? (
                <Link
                  to="/syllabus"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Open Syllabus Manager
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-4">
            {groupedByDate.map(([dateStr, items]) => {
              const dayStudyMins = items
                .filter((s) => s.sessionType !== 'break')
                .reduce((acc, s) => acc + s.durationMinutes, 0);

              return (
                <div key={dateStr} className="rounded-xl border border-neutral-200 bg-white">
                  <div className="flex items-center justify-between border-b border-neutral-100 bg-neutral-50/70 px-4 py-2.5">
                    <span className="text-xs font-semibold text-neutral-950">
                      {dateStr === today ? `Today · ${formatReadableDate(dateStr)}` : formatReadableDate(dateStr)}
                    </span>
                    <span className="font-mono text-xs text-neutral-500 tabular-nums">
                      {(dayStudyMins / 60).toFixed(1)}h planned
                    </span>
                  </div>

                  <div className="divide-y divide-neutral-100">
                    {items.map((sess) => {
                      const subj = sess.subjectId ? subjectMap.get(sess.subjectId) : undefined;
                      const color = subj
                        ? SUBJECT_COLOR_CLASSES[subj.colorToken]
                        : SUBJECT_COLOR_CLASSES.slate;
                      const isBreak = sess.sessionType === 'break';
                      const done = sess.status === 'completed';

                      return (
                        <div
                          key={sess.id}
                          className={`flex items-center justify-between gap-3 px-4 py-3 ${
                            isBreak ? 'bg-neutral-50/50' : ''
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {isBreak ? (
                              <Coffee className="h-4 w-4 shrink-0 text-neutral-400" />
                            ) : (
                              <button
                                type="button"
                                onClick={() => toggleStudySessionComplete(sess)}
                                className="shrink-0 cursor-pointer"
                                aria-label="Toggle study session complete"
                              >
                                {done ? (
                                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                                ) : (
                                  <Circle className="h-5 w-5 text-neutral-300 hover:text-blue-600" />
                                )}
                              </button>
                            )}

                            <div className="min-w-0">
                              <p
                                className={`truncate text-sm font-medium ${
                                  done
                                    ? 'line-through text-neutral-400'
                                    : isBreak
                                      ? 'text-neutral-600'
                                      : 'text-neutral-950'
                                }`}
                              >
                                {sess.title}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
                                <span className="font-mono tabular-nums">{sess.startTime}</span>
                                <span>·</span>
                                <span className="tabular-nums">{sess.durationMinutes} min</span>
                                {subj && (
                                  <>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <span className={`h-2 w-2 rounded-full ${color.dot}`} />
                                      {subj.name}
                                    </span>
                                  </>
                                )}
                                <span>·</span>
                                <span className="capitalize">{sess.sessionType}</span>
                                {sess.isManual && <span>· Manual</span>}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            {!isBreak && (
                              <button
                                type="button"
                                onClick={() => openEditSession(sess)}
                                aria-label="Edit session"
                                className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(sess)}
                              aria-label="Delete session"
                              className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        title={editingSession ? 'Reschedule Study Session' : 'Add Manual Study Block'}
      >
        <form onSubmit={handleSaveManual} className="space-y-4">
          <div>
            <label className={LABEL_CLASS}>Session title *</label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g., Solve Past Calculus Exam Papers"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Subject</label>
              <select
                value={formSubjectId}
                onChange={(e) => setFormSubjectId(e.target.value)}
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
            <div>
              <label className={LABEL_CLASS}>Session type</label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as StudySessionType)}
                className={INPUT_CLASS}
              >
                <option value="study">Study</option>
                <option value="revision">Revision</option>
                <option value="focus">Focus</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Date</label>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Start time</label>
              <input
                type="time"
                required
                value={formStartTime}
                onChange={(e) => setFormStartTime(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Duration (min)</label>
              <input
                type="number"
                min={10}
                max={360}
                value={formDuration}
                onChange={(e) => setFormDuration(Number(e.target.value) || 45)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setSessionModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingSession ? 'Save Changes' : 'Add Block'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Study Session"
        message={`Remove "${deleteTarget?.title}" from your planner?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteStudySession(deleteTarget.id);
          addToast({ type: 'info', title: 'Session removed' });
        }}
      />
    </AppShell>
  );
}
