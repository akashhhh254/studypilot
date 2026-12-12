import { useMemo, useState } from 'react';
import { Check, Plus, Trash2, UserCheck, X } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  Button,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
  StatusIndicator,
} from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import { formatLocalDate, formatReadableDate } from '../utils/date';

export function AttendancePage() {
  const { subjects, attendance, addAttendance, deleteAttendance, addToast } = useStudyPilot();
  const today = formatLocalDate();

  const [modalOpen, setModalOpen] = useState(false);
  const [subjectId, setSubjectId] = useState('');
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState<'present' | 'absent'>('present');
  const [targetPercent, setTargetPercent] = useState(75);
  const [notes, setNotes] = useState('');

  const subjectSummaries = useMemo(() => {
    const grouped = new Map<
      string,
      { key: string; name: string; present: number; total: number; target: number }
    >();

    for (const rec of attendance) {
      const key = rec.subjectId || rec.subjectName;
      const existing = grouped.get(key) ?? {
        key,
        name: rec.subjectName,
        present: 0,
        total: 0,
        target: rec.targetPercent || 75,
      };
      existing.total += 1;
      if (rec.status === 'present') existing.present += 1;
      existing.target = rec.targetPercent || existing.target;
      grouped.set(key, existing);
    }

    return Array.from(grouped.values()).map((item) => {
      const pct = item.total > 0 ? Math.round((item.present / item.total) * 100) : 0;
      const t = item.target / 100;
      let guidance = 'On track';
      if (t > 0 && t < 1) {
        if (pct < item.target) {
          const needed = Math.ceil((t * item.total - item.present) / (1 - t));
          guidance = `Attend next ${Math.max(1, needed)} class(es) to reach ${item.target}%`;
        } else {
          const safeSkips = Math.floor((item.present - t * item.total) / t);
          guidance =
            safeSkips > 0
              ? `Can miss up to ${safeSkips} class(es) and stay ≥ ${item.target}%`
              : `Maintain attendance to hold ${item.target}%`;
        }
      }
      return { ...item, pct, guidance };
    });
  }, [attendance]);

  const overallStats = useMemo(() => {
    const total = attendance.length;
    const present = attendance.filter((a) => a.status === 'present').length;
    const pct = total > 0 ? Math.round((present / total) * 100) : 0;
    return { total, present, absent: total - present, pct };
  }, [attendance]);

  const quickMark = async (
    subjName: string,
    subjId: string,
    target: number,
    markStatus: 'present' | 'absent'
  ) => {
    await addAttendance({
      subjectId: subjId,
      subjectName: subjName,
      date: today,
      status: markStatus,
      targetPercent: target,
    });
    addToast({
      type: 'success',
      title: `Marked ${markStatus} for ${subjName}`,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedSubj = subjects.find((s) => s.id === subjectId);
    const resolvedName = selectedSubj ? selectedSubj.name : customSubjectName.trim();
    if (!resolvedName) return;

    await addAttendance({
      subjectId: selectedSubj?.id || '',
      subjectName: resolvedName,
      date,
      status,
      targetPercent,
      notes,
    });
    addToast({ type: 'success', title: 'Attendance logged' });
    setModalOpen(false);
    setCustomSubjectName('');
    setNotes('');
  };

  return (
    <AppShell
      title="Attendance Tracker"
      subtitle="Log present and absent classes, monitor subject-wise percentages, and check minimum class targets."
      actions={
        <Button
          onClick={() => {
            setSubjectId(subjects[0]?.id || '');
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Log Class Attendance
        </Button>
      }
    >
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Overall Attendance</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-neutral-950">
            {overallStats.pct}%
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Classes Attended</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-emerald-700">
            {overallStats.present}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Classes Missed</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-rose-600">
            {overallStats.absent}
          </p>
        </div>
      </div>

      {attendance.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="h-5 w-5" />}
          title="No attendance logs yet"
          description="Log your first lecture or lab class to calculate subject-wise percentages and safe margin targets."
          action={
            <Button
              onClick={() => {
                setSubjectId(subjects[0]?.id || '');
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Log First Class
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Subject Breakdown
            </h2>
            {subjectSummaries.map((item) => {
              const below = item.pct < item.target;
              const matchedSubj = subjects.find((s) => s.id === item.key || s.name === item.name);
              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-neutral-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-semibold text-neutral-950">
                        {item.name}
                      </h3>
                      <p className="text-xs text-neutral-500 tabular-nums">
                        {item.present}/{item.total} classes · Target {item.target}%
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-lg font-bold tabular-nums ${
                          below ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {item.pct}%
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          quickMark(item.name, matchedSubj?.id || '', item.target, 'present')
                        }
                        title="Quick mark Present today"
                        className="rounded-lg border border-neutral-200 p-1.5 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          quickMark(item.name, matchedSubj?.id || '', item.target, 'absent')
                        }
                        title="Quick mark Absent today"
                        className="rounded-lg border border-neutral-200 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div
                      className={`h-full rounded-full ${below ? 'bg-rose-600' : 'bg-emerald-600'}`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                  <p className={`mt-2.5 text-xs ${below ? 'text-rose-700 font-medium' : 'text-neutral-600'}`}>
                    {item.guidance}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-5">
            <h2 className="mb-4 font-display text-base font-semibold text-neutral-950">
              Recent Attendance Log
            </h2>
            <div className="max-h-[540px] divide-y divide-neutral-200 overflow-y-auto rounded-xl border border-neutral-200 bg-white">
              {[...attendance]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between gap-2 p-3.5">
                    <div>
                      <p className="text-sm font-medium text-neutral-950">{rec.subjectName}</p>
                      <p className="text-xs text-neutral-500">
                        {formatReadableDate(rec.date)}
                        {rec.notes ? ` · ${rec.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusIndicator status={rec.status} />
                      <button
                        type="button"
                        onClick={() => deleteAttendance(rec.id)}
                        aria-label="Delete attendance record"
                        className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Attendance">
        <form onSubmit={handleSave} className="space-y-4">
          {subjects.length > 0 ? (
            <div>
              <label className={LABEL_CLASS}>Subject</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className={INPUT_CLASS}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
                <option value="__custom">Other / Custom subject</option>
              </select>
            </div>
          ) : null}

          {(subjects.length === 0 || subjectId === '__custom') && (
            <div>
              <label className={LABEL_CLASS}>Subject name *</label>
              <input
                type="text"
                required
                value={customSubjectName}
                onChange={(e) => setCustomSubjectName(e.target.value)}
                placeholder="e.g., Physics Lab"
                className={INPUT_CLASS}
              />
            </div>
          )}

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
              <label className={LABEL_CLASS}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'present' | 'absent')}
                className={INPUT_CLASS}
              >
                <option value="present">Present</option>
                <option value="absent">Absent</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Target %</label>
              <input
                type="number"
                min={1}
                max={100}
                value={targetPercent}
                onChange={(e) => setTargetPercent(Number(e.target.value) || 75)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Notes (optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Morning lecture / lab session"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Attendance</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
