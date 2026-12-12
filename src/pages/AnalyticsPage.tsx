import { useMemo, useState } from 'react';
import { BarChart3, Printer, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../components/layout/AppShell';
import { Button, EmptyState, Modal } from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import { requestStudyStrategy } from '../services/aiService';
import { addDays, formatLocalDate } from '../utils/date';

export function AnalyticsPage() {
  const {
    subjects,
    topics,
    tasks,
    studySessions,
    quizAttempts,
    attendance,
    grades,
    aiAvailable,
  } = useStudyPilot();

  const today = formatLocalDate();
  const [strategyModal, setStrategyModal] = useState<{
    loading: boolean;
    text: string;
    error: string;
  } | null>(null);

  const totalHoursAllTime = useMemo(() => {
    const mins = studySessions
      .filter((s) => s.status === 'completed' && s.sessionType !== 'break')
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    return (mins / 60).toFixed(1);
  }, [studySessions]);

  const syllabusPct = useMemo(() => {
    if (topics.length === 0) return 0;
    const done = topics.filter((t) => t.status === 'completed').length;
    return Math.round((done / topics.length) * 100);
  }, [topics]);

  const assignmentCompletionPct = useMemo(() => {
    if (tasks.length === 0) return 0;
    const done = tasks.filter((t) => t.status === 'completed').length;
    return Math.round((done / tasks.length) * 100);
  }, [tasks]);

  const quizAvgPct = useMemo(() => {
    if (quizAttempts.length === 0) return 0;
    return Math.round(
      quizAttempts.reduce((acc, a) => acc + a.scorePercent, 0) / quizAttempts.length
    );
  }, [quizAttempts]);

  const attendancePct = useMemo(() => {
    if (attendance.length === 0) return null;
    const present = attendance.filter((a) => a.status === 'present').length;
    return Math.round((present / attendance.length) * 100);
  }, [attendance]);

  const revisionCount = useMemo(
    () => topics.filter((t) => t.markedForRevision).length,
    [topics]
  );
  const revisedAtLeastOnce = useMemo(
    () => topics.filter((t) => t.markedForRevision && t.revisionStage > 0).length,
    [topics]
  );

  const weeklyHoursData = useMemo(() => {
    const days: Array<{ day: string; hours: number }> = [];
    for (let offset = -6; offset <= 0; offset++) {
      const dStr = addDays(today, offset);
      const mins = studySessions
        .filter((s) => s.date === dStr && s.status === 'completed' && s.sessionType !== 'break')
        .reduce((acc, s) => acc + s.durationMinutes, 0);
      const label = new Date(`${dStr}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
      days.push({ day: label, hours: Number((mins / 60).toFixed(2)) });
    }
    return days;
  }, [studySessions, today]);

  const subjectChartData = useMemo(
    () =>
      subjects.map((subj) => {
        const subTopics = topics.filter((t) => t.subjectId === subj.id);
        const done = subTopics.filter((t) => t.status === 'completed').length;
        const pct = subTopics.length > 0 ? Math.round((done / subTopics.length) * 100) : 0;
        return {
          name: subj.code || subj.name.slice(0, 14),
          completion: pct,
        };
      }),
    [subjects, topics]
  );

  const handleGenerateStrategy = async () => {
    setStrategyModal({ loading: true, text: '', error: '' });
    try {
      const summary = [
        `Subjects: ${subjects.length}`,
        `Syllabus completion: ${syllabusPct}% (${topics.filter((t) => t.status === 'completed').length}/${topics.length} topics)`,
        `Total logged study hours: ${totalHoursAllTime}h`,
        `Assignments completion: ${assignmentCompletionPct}% (${tasks.filter((t) => t.status !== 'completed').length} pending)`,
        `Average quiz score: ${quizAvgPct}% (${quizAttempts.length} attempts)`,
        `Attendance: ${attendancePct !== null ? `${attendancePct}%` : 'No logs'}`,
        `Recorded exam grades: ${grades.length}`,
      ].join('\n');
      const text = await requestStudyStrategy(summary);
      setStrategyModal({ loading: false, text, error: '' });
    } catch (err) {
      setStrategyModal({
        loading: false,
        text: '',
        error: err instanceof Error ? err.message : 'Unable to generate strategy.',
      });
    }
  };

  return (
    <AppShell
      title="Analytics & Academic Reports"
      subtitle="Live performance metrics computed from your study sessions, syllabus, quizzes, assignments, and attendance."
      actions={
        <>
          {aiAvailable && (
            <Button variant="secondary" onClick={handleGenerateStrategy}>
              <Sparkles className="h-4 w-4 text-blue-600" />
              Study Strategy
            </Button>
          )}
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print / Save PDF Report
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Total Study Hours</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-950">
            {totalHoursAllTime}h
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Syllabus Completed</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-950">
            {syllabusPct}%
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Assignments Done</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-950">
            {assignmentCompletionPct}%
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Quiz Average</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-blue-700">
            {quizAvgPct}%
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Attendance & Revision</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-950">
            {attendancePct !== null ? `${attendancePct}%` : '—'}
          </p>
          <p className="text-[11px] text-neutral-500 tabular-nums">
            {revisedAtLeastOnce}/{revisionCount} revised
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-neutral-200 bg-white p-5">
          <h2 className="font-display text-base font-semibold text-neutral-950">
            Completed Study Hours (Last 7 Days)
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyHoursData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#737373' }} />
                <YAxis tick={{ fontSize: 11, fill: '#737373' }} />
                <Tooltip />
                <Bar dataKey="hours" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-neutral-200 bg-white p-5">
          <h2 className="font-display text-base font-semibold text-neutral-950">
            Subject Syllabus Completion (%)
          </h2>
          {subjects.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<BarChart3 className="h-5 w-5" />}
                title="No subject data yet"
                description="Add subjects and topics to visualize completion percentages by subject."
              />
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#737373' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#737373' }} />
                  <Tooltip />
                  <Bar dataKey="completion" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <Modal
        open={Boolean(strategyModal)}
        onClose={() => setStrategyModal(null)}
        title="Personalized Study Strategy"
      >
        {strategyModal?.loading ? (
          <p className="py-6 text-sm text-neutral-500">Analyzing your academic metrics...</p>
        ) : strategyModal?.error ? (
          <p className="text-sm text-rose-700">{strategyModal.error}</p>
        ) : (
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">
            {strategyModal?.text}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
