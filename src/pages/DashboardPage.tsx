import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Flame,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { EmptyState, PriorityText, SUBJECT_COLOR_CLASSES } from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import { addDays, daysBetween, formatLocalDate, formatReadableDate, getGreeting } from '../utils/date';

export function DashboardPage() {
  const {
    profile,
    subjects,
    topics,
    tasks,
    notes,
    quizAttempts,
    mockAttempts,
    studySessions,
    attendance,
    toggleStudySessionComplete,
    updateTask,
  } = useStudyPilot();

  const today = formatLocalDate();
  const weekAgo = addDays(today, -6);

  const completedTopicsCount = topics.filter((t) => t.status === 'completed').length;
  const syllabusPercent = topics.length > 0 ? Math.round((completedTopicsCount / topics.length) * 100) : 0;

  const todaySessions = useMemo(
    () =>
      studySessions
        .filter((s) => s.date === today && s.sessionType !== 'break')
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [studySessions, today]
  );

  const todayCompletedHours = useMemo(() => {
    const mins = studySessions
      .filter((s) => s.date === today && s.status === 'completed' && s.sessionType !== 'break')
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    return Number((mins / 60).toFixed(1));
  }, [studySessions, today]);

  const weeklyStudyHoursNum = useMemo(() => {
    const mins = studySessions
      .filter((s) => s.status === 'completed' && s.sessionType !== 'break' && s.date >= weekAgo && s.date <= today)
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    return Number((mins / 60).toFixed(1));
  }, [studySessions, weekAgo, today]);

  const weeklyStudyHours = weeklyStudyHoursNum.toFixed(1);

  const totalCompletedMinutes = useMemo(
    () =>
      studySessions
        .filter((s) => s.status === 'completed' && s.sessionType !== 'break')
        .reduce((acc, s) => acc + s.durationMinutes, 0),
    [studySessions]
  );

  const studyStreak = useMemo(() => {
    const completedDays = new Set(
      studySessions
        .filter((s) => s.status === 'completed' && s.sessionType !== 'break')
        .map((s) => s.date)
    );
    if (completedDays.size === 0) return 0;
    let streak = 0;
    let cursor = completedDays.has(today) ? today : addDays(today, -1);
    while (completedDays.has(cursor)) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }, [studySessions, today]);

  const dueTodayOrSoonTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== 'completed')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 5),
    [tasks]
  );

  const upcomingExams = useMemo(
    () =>
      subjects
        .filter((s) => s.examDate && s.examDate >= today)
        .sort((a, b) => (a.examDate || '').localeCompare(b.examDate || ''))
        .slice(0, 4),
    [subjects, today]
  );

  const dueRevisions = useMemo(
    () =>
      topics.filter(
        (t) => t.markedForRevision && (!t.nextRevisionDate || t.nextRevisionDate <= today)
      ),
    [topics, today]
  );

  const recentNotes = useMemo(() => [...notes].slice(0, 4), [notes]);

  const attendanceRate = useMemo(() => {
    if (attendance.length === 0) return null;
    const present = attendance.filter((a) => a.status === 'present').length;
    return Math.round((present / attendance.length) * 100);
  }, [attendance]);

  // Transparent Preparation Index computed solely from real records
  const preparationMetrics = useMemo(() => {
    const allTestScores = [
      ...quizAttempts.map((q) => q.scorePercent),
      ...mockAttempts.map((m) => Math.max(0, m.percentage)),
    ];
    const testAvg =
      allTestScores.length > 0
        ? Math.round(allTestScores.reduce((a, b) => a + b, 0) / allTestScores.length)
        : 0;

    const flaggedRev = topics.filter((t) => t.markedForRevision);
    const revDone = flaggedRev.filter((t) => t.revisionStage > 0).length;
    const revisionPct =
      flaggedRev.length > 0 ? Math.round((revDone / flaggedRev.length) * 100) : syllabusPercent;

    const hasAnyData = topics.length > 0 || allTestScores.length > 0;
    const indexScore = hasAnyData
      ? Math.round(syllabusPercent * 0.5 + testAvg * 0.3 + revisionPct * 0.2)
      : 0;

    return { indexScore, testAvg, revisionPct, totalTests: allTestScores.length };
  }, [quizAttempts, mockAttempts, topics, syllabusPercent]);

  const dailyGoalHours = profile?.dailyStudyHours ?? 3;
  const weeklyGoalHours = profile?.weeklyStudyGoalHours ?? Math.round(dailyGoalHours * 7);
  const subjectTargetPercent = profile?.subjectTargetPercent ?? 80;

  const milestones = useMemo(
    () => [
      { label: 'Subjects organized', unlocked: subjects.length > 0 },
      { label: '50% Syllabus milestone', unlocked: syllabusPercent >= 50 },
      { label: 'Mock exam completed', unlocked: mockAttempts.length > 0 },
      { label: '7-day study streak', unlocked: studyStreak >= 7 },
      { label: '10+ study hours logged', unlocked: totalCompletedMinutes >= 600 },
    ],
    [subjects.length, syllabusPercent, mockAttempts.length, studyStreak, totalCompletedMinutes]
  );

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const firstName = (profile?.fullName || 'Student').split(' ')[0];

  return (
    <AppShell
      title={`${getGreeting()}, ${firstName}`}
      subtitle={`${new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      })}${profile?.courseOrClass ? ` · ${profile.courseOrClass}` : ''}`}
      actions={
        <>
          <Link
            to="/focus"
            className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-900 hover:bg-neutral-50"
          >
            <Clock className="h-4 w-4 text-blue-600" />
            Start Focus Mode
          </Link>
          <Link
            to="/planner"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <CalendarClock className="h-4 w-4" />
            Plan Study Schedule
          </Link>
        </>
      }
    >
      {/* Metrics Band */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs font-medium text-neutral-500">Syllabus Completion</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-neutral-950">
            {syllabusPercent}%
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {completedTopicsCount} of {topics.length} topics completed
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs font-medium text-neutral-500">Study Hours (7 Days)</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-neutral-950">
            {weeklyStudyHours}h
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Daily target: {dailyGoalHours}h · Weekly: {weeklyGoalHours}h
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-neutral-500">Study Streak</p>
            <Flame className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-neutral-950">
            {studyStreak} {studyStreak === 1 ? 'day' : 'days'}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {dueRevisions.length} revision {dueRevisions.length === 1 ? 'topic' : 'topics'} due
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs font-medium text-neutral-500">Pending Assignments</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-neutral-950">
            {tasks.filter((t) => t.status !== 'completed').length}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {attendanceRate !== null ? `Attendance: ${attendanceRate}%` : `${subjects.length} active subjects`}
          </p>
        </div>
      </div>

      {/* Academic Goals & Exam Preparation Index */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-neutral-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Academic Study Goals
            </h2>
            <Link to="/settings" className="text-xs font-medium text-blue-600 hover:underline">
              Edit targets
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <div className="flex justify-between text-xs">
                <span className="text-neutral-600">Daily Goal</span>
                <span className="font-mono font-semibold tabular-nums text-neutral-950">
                  {todayCompletedHours}/{dailyGoalHours}h
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{
                    width: `${Math.min(100, Math.round((todayCompletedHours / dailyGoalHours) * 100))}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="text-neutral-600">Weekly Goal</span>
                <span className="font-mono font-semibold tabular-nums text-neutral-950">
                  {weeklyStudyHoursNum}/{weeklyGoalHours}h
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                <div
                  className="h-full rounded-full bg-emerald-600"
                  style={{
                    width: `${Math.min(100, Math.round((weeklyStudyHoursNum / weeklyGoalHours) * 100))}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="text-neutral-600">Syllabus Target</span>
                <span className="font-mono font-semibold tabular-nums text-neutral-950">
                  {syllabusPercent}/{subjectTargetPercent}%
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{
                    width: `${Math.min(100, Math.round((syllabusPercent / subjectTargetPercent) * 100))}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-neutral-100 pt-3">
            {milestones.map((m) => (
              <span
                key={m.label}
                className={`inline-flex items-center gap-1.5 text-xs ${
                  m.unlocked ? 'font-medium text-emerald-700' : 'text-neutral-400'
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                {m.label}
              </span>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-neutral-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Exam Preparation Tracker
            </h2>
            <Link to="/analytics" className="text-xs font-medium text-blue-600 hover:underline">
              Full Analytics
            </Link>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <div>
              <p className="font-display text-3xl font-bold tabular-nums text-blue-700">
                {preparationMetrics.indexScore}%
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                Syllabus ({syllabusPercent}%) · Tests ({preparationMetrics.testAvg}% across{' '}
                {preparationMetrics.totalTests}) · Revisions ({preparationMetrics.revisionPct}%)
              </p>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-neutral-400">
            Preparation tracker computed from your completed topics, quizzes/mock scores, and
            spaced revision logs.
          </p>
        </section>
      </div>

      {/* Main Content Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Today's Study Schedule */}
        <section className="rounded-xl border border-neutral-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5">
            <div>
              <h2 className="font-display text-base font-semibold text-neutral-950">
                Today&apos;s Study Plan
              </h2>
              <p className="text-xs text-neutral-500">
                Mark scheduled sessions complete as you progress.
              </p>
            </div>
            <Link
              to="/planner"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
            >
              Open Planner
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4">
            {todaySessions.length === 0 ? (
              <EmptyState
                icon={<CalendarClock className="h-5 w-5" />}
                title="No study sessions scheduled for today"
                description="Add syllabus topics and run the Smart Study Planner to generate today's blocks."
                action={
                  <Link
                    to="/planner"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Generate Schedule
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-neutral-100">
                {todaySessions.map((session) => {
                  const subj = session.subjectId ? subjectMap.get(session.subjectId) : undefined;
                  const done = session.status === 'completed';
                  return (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <button
                        type="button"
                        onClick={() => toggleStudySessionComplete(session)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                      >
                        <CheckCircle2
                          className={`h-5 w-5 shrink-0 ${
                            done ? 'text-emerald-600' : 'text-neutral-300 hover:text-blue-600'
                          }`}
                        />
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-medium ${
                              done ? 'line-through text-neutral-400' : 'text-neutral-950'
                            }`}
                          >
                            {session.title}
                          </p>
                          <p className="text-xs text-neutral-500">
                            {subj ? subj.name : 'General'} · {session.startTime} ·{' '}
                            <span className="tabular-nums">{session.durationMinutes} min</span> ·{' '}
                            <span className="capitalize">{session.sessionType}</span>
                          </p>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Assignments Due & Upcoming Exams */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-neutral-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5">
              <h2 className="font-display text-base font-semibold text-neutral-950">
                Assignments Due
              </h2>
              <Link to="/assignments" className="text-xs font-medium text-blue-600 hover:underline">
                View all
              </Link>
            </div>
            <div className="mt-3">
              {dueTodayOrSoonTasks.length === 0 ? (
                <p className="py-6 text-center text-xs text-neutral-500">
                  No pending assignments right now.
                </p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {dueTodayOrSoonTasks.map((task) => {
                    const subj = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
                    const overdue = task.dueDate < today;
                    return (
                      <div key={task.id} className="flex items-center justify-between gap-3 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateTask({
                              ...task,
                              status: 'completed',
                              completedAt: new Date().toISOString(),
                            })
                          }
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                        >
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-neutral-300 hover:text-emerald-600" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-neutral-950">
                              {task.title}
                            </p>
                            <p className="text-xs text-neutral-500">
                              {subj ? `${subj.name} · ` : ''}
                              <span className={overdue ? 'font-medium text-rose-600' : ''}>
                                {overdue ? `Overdue (${task.dueDate})` : formatReadableDate(task.dueDate)}
                              </span>
                            </p>
                          </div>
                        </button>
                        <PriorityText priority={task.priority} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-neutral-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5">
              <h2 className="font-display text-base font-semibold text-neutral-950">
                Upcoming Exams
              </h2>
              <Link to="/subjects" className="text-xs font-medium text-blue-600 hover:underline">
                Manage subjects
              </Link>
            </div>
            <div className="mt-3">
              {upcomingExams.length === 0 ? (
                <p className="py-6 text-center text-xs text-neutral-500">
                  Add exam dates to your subjects to track countdowns.
                </p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {upcomingExams.map((subj) => {
                    const daysLeft = subj.examDate ? daysBetween(today, subj.examDate) : 0;
                    const color = SUBJECT_COLOR_CLASSES[subj.colorToken] ?? SUBJECT_COLOR_CLASSES.blue;
                    return (
                      <div key={subj.id} className="flex items-center justify-between py-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${color.dot}`} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-neutral-950">
                              {subj.name}
                            </p>
                            <p className="text-xs text-neutral-500">
                              {formatReadableDate(subj.examDate)}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold tabular-nums text-neutral-800">
                          {daysLeft === 0 ? 'Today' : `${daysLeft}d left`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Row: Subject Progress & Recent Notes / Quick Links */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-neutral-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Subject Progress Overview
            </h2>
            <Link to="/syllabus" className="text-xs font-medium text-blue-600 hover:underline">
              Syllabus Manager
            </Link>
          </div>
          {subjects.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="No subjects added yet"
                description="Create your subjects first so you can add syllabus chapters, assignments, and schedules."
                action={
                  <Link
                    to="/subjects"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Subject
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {subjects.slice(0, 6).map((subj) => {
                const subTopics = topics.filter((t) => t.subjectId === subj.id);
                const done = subTopics.filter((t) => t.status === 'completed').length;
                const pct = subTopics.length > 0 ? Math.round((done / subTopics.length) * 100) : 0;
                const color = SUBJECT_COLOR_CLASSES[subj.colorToken] ?? SUBJECT_COLOR_CLASSES.blue;
                return (
                  <div key={subj.id}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-neutral-900">
                        {subj.code ? `${subj.code} · ` : ''}
                        {subj.name}
                      </span>
                      <span className="tabular-nums text-neutral-500">
                        {done}/{subTopics.length} topics ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                      <div
                        className={`h-full rounded-full ${color.dot}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-neutral-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Recent Notes &amp; Quick Actions
            </h2>
            <Link to="/notes" className="text-xs font-medium text-blue-600 hover:underline">
              Library
            </Link>
          </div>
          {recentNotes.length === 0 ? (
            <p className="py-6 text-center text-xs text-neutral-500">
              No notes or PDFs uploaded yet.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-neutral-100">
              {recentNotes.map((n) => (
                <Link
                  key={n.id}
                  to={`/notes?doc=${n.id}`}
                  className="flex items-center justify-between py-2.5 hover:bg-neutral-50/70"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-neutral-400" />
                    <span className="truncate text-sm font-medium text-neutral-900">{n.title}</span>
                  </div>
                  <span className="text-xs text-neutral-400">
                    {n.hasPdf ? `${n.pageCount || 1}p PDF` : 'Note'}
                  </span>
                </Link>
              ))}
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-neutral-100 pt-4">
            <Link
              to="/mock-tests"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-blue-600" />
              Mocks
            </Link>
            <Link
              to="/revision"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            >
              <RefreshCw className="h-3.5 w-3.5 text-blue-600" />
              Revise ({dueRevisions.length})
            </Link>
            <Link
              to="/quiz"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            >
              <BookOpen className="h-3.5 w-3.5 text-blue-600" />
              Quiz Bank
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
