import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Pause, Play, RotateCcw } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Button, INPUT_CLASS, LABEL_CLASS } from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import { formatLocalDate, formatReadableDate } from '../utils/date';

type TimerPreset = 'pomodoro' | 'deep' | 'custom';

export function FocusModePage() {
  const { subjects, topics, studySessions, addStudySession, addToast } = useStudyPilot();
  const today = formatLocalDate();

  const [preset, setPreset] = useState<TimerPreset>('pomodoro');
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [customTitle, setCustomTitle] = useState('');

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const subjectTopics = useMemo(
    () => (subjectId ? topics.filter((t) => t.subjectId === subjectId) : topics),
    [topics, subjectId]
  );

  const applyPreset = (nextPreset: TimerPreset) => {
    setRunning(false);
    setMode('focus');
    setPreset(nextPreset);
    if (nextPreset === 'pomodoro') {
      setFocusMinutes(25);
      setBreakMinutes(5);
      setSecondsLeft(25 * 60);
    } else if (nextPreset === 'deep') {
      setFocusMinutes(50);
      setBreakMinutes(10);
      setSecondsLeft(50 * 60);
    } else {
      setSecondsLeft(focusMinutes * 60);
    }
  };

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (secondsLeft !== 0) return;

    async function handlePhaseEnd() {
      if (mode === 'focus') {
        const chosenTopic = topics.find((t) => t.id === topicId);
        const chosenSubject = subjects.find((s) => s.id === subjectId);
        const title =
          customTitle.trim() ||
          chosenTopic?.title ||
          (chosenSubject ? `${chosenSubject.name} Focus Session` : 'Deep Focus Session');

        const now = new Date();
        const startTime = `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`;

        await addStudySession({
          subjectId,
          topicId,
          title,
          date: today,
          startTime,
          durationMinutes: focusMinutes,
          sessionType: 'focus',
          status: 'completed',
          isManual: true,
        });

        addToast({
          type: 'success',
          title: `Completed ${focusMinutes}-min focus session`,
          description: `Logged to your study history. Starting ${breakMinutes}-min break.`,
        });
        setMode('break');
        setSecondsLeft(breakMinutes * 60);
      } else {
        addToast({
          type: 'info',
          title: 'Break finished',
          description: 'Ready for your next focus session.',
        });
        setMode('focus');
        setSecondsLeft(focusMinutes * 60);
      }
    }

    void handlePhaseEnd();
  }, [
    secondsLeft,
    mode,
    focusMinutes,
    breakMinutes,
    subjectId,
    topicId,
    customTitle,
    topics,
    subjects,
    today,
    addStudySession,
    addToast,
  ]);

  const handleLogEarly = async () => {
    const elapsedSeconds = focusMinutes * 60 - secondsLeft;
    const elapsedMins = Math.max(1, Math.round(elapsedSeconds / 60));
    const chosenTopic = topics.find((t) => t.id === topicId);
    const chosenSubject = subjects.find((s) => s.id === subjectId);
    const title =
      customTitle.trim() ||
      chosenTopic?.title ||
      (chosenSubject ? `${chosenSubject.name} Focus Session` : 'Focus Study Session');
    const now = new Date();
    const startTime = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    await addStudySession({
      subjectId,
      topicId,
      title,
      date: today,
      startTime,
      durationMinutes: elapsedMins,
      sessionType: 'focus',
      status: 'completed',
      isManual: true,
    });
    setRunning(false);
    setMode('focus');
    setSecondsLeft(focusMinutes * 60);
    addToast({ type: 'success', title: `Logged ${elapsedMins} minutes to your study streak` });
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const recentFocusSessions = useMemo(
    () =>
      studySessions
        .filter((s) => s.status === 'completed' && (s.sessionType === 'focus' || s.sessionType === 'study'))
        .slice(0, 8),
    [studySessions]
  );

  const todayFocusMinutes = useMemo(
    () =>
      studySessions
        .filter(
          (s) =>
            s.date === today &&
            s.status === 'completed' &&
            s.sessionType !== 'break'
        )
        .reduce((acc, s) => acc + s.durationMinutes, 0),
    [studySessions, today]
  );

  return (
    <AppShell
      title="Study Focus Mode"
      subtitle="Run distraction-free Pomodoro or custom focus timers that automatically log completed hours to your workspace."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-10 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-neutral-200 bg-white p-1">
              {(
                [
                  { id: 'pomodoro', label: 'Pomodoro (25/5)' },
                  { id: 'deep', label: 'Deep Work (50/10)' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyPreset(item.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    preset === item.id ? 'bg-blue-600 text-white' : 'text-neutral-600'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              {mode === 'focus' ? 'Focus Phase' : 'Break Phase'}
            </span>
          </div>

          {preset === 'custom' && (
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>Focus minutes</label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={focusMinutes}
                  onChange={(e) => {
                    const val = Math.min(180, Math.max(5, Number(e.target.value) || 25));
                    setFocusMinutes(val);
                    if (!running && mode === 'focus') setSecondsLeft(val * 60);
                  }}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Break minutes</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={breakMinutes}
                  onChange={(e) =>
                    setBreakMinutes(Math.min(60, Math.max(1, Number(e.target.value) || 5)))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}

          <div className="my-10 flex flex-col items-center justify-center">
            <div className="font-mono text-6xl font-bold tracking-tight tabular-nums text-neutral-950 sm:text-7xl">
              {mins}:{secs}
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              {mode === 'focus'
                ? 'Stay on one topic until the timer completes.'
                : 'Step away and rest before the next block.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button onClick={() => setRunning(!running)} size="lg">
              {running ? (
                <>
                  <Pause className="h-4 w-4" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Start Timer
                </>
              )}
            </Button>

            <Button
              variant="secondary"
              size="lg"
              onClick={() => {
                setRunning(false);
                setSecondsLeft((mode === 'focus' ? focusMinutes : breakMinutes) * 60);
              }}
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </Button>

            {mode === 'focus' && secondsLeft < focusMinutes * 60 && (
              <Button variant="secondary" size="lg" onClick={handleLogEarly}>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Finish &amp; Log Now
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <p className="text-xs font-medium text-neutral-500">Daily Focus Time (Today)</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums text-neutral-950">
              {Math.floor(todayFocusMinutes / 60)}h {todayFocusMinutes % 60}m
            </p>
            <p className="mt-1 text-xs text-neutral-500 tabular-nums">
              {todayFocusMinutes} minutes completed today
            </p>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Link Session to Subject / Topic
            </h2>
            <div>
              <label className={LABEL_CLASS}>Subject (optional)</label>
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setTopicId('');
                }}
                className={INPUT_CLASS}
              >
                <option value="">General Study</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Syllabus topic (optional)</label>
              <select
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">None selected</option>
                {subjectTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Custom label (optional)</label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g., Practice Mock Set 2"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <h3 className="font-display text-base font-semibold text-neutral-950">
              Recent Completed Study Sessions
            </h3>
            {recentFocusSessions.length === 0 ? (
              <div className="py-6 text-center text-xs text-neutral-500">
                <Clock className="mx-auto mb-2 h-5 w-5 text-neutral-300" />
                Complete a focus timer block to log your first session.
              </div>
            ) : (
              <div className="mt-3 divide-y divide-neutral-100">
                {recentFocusSessions.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-neutral-950">{s.title}</p>
                      <p className="text-neutral-500">
                        {s.subjectId && subjectMap.get(s.subjectId)?.name
                          ? `${subjectMap.get(s.subjectId)?.name} · `
                          : ''}
                        {formatReadableDate(s.date)}
                      </p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-blue-700">
                      {s.durationMinutes}m
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
