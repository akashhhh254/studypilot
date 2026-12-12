import { useMemo, useState } from 'react';
import { Award, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../components/layout/AppShell';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
} from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import type { GradeRecord } from '../types/models';
import { formatLocalDate, formatReadableDate } from '../utils/date';

export function GradesPage() {
  const { subjects, grades, addGrade, updateGrade, deleteGrade, addToast } = useStudyPilot();
  const today = formatLocalDate();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GradeRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GradeRecord | null>(null);

  const [subjectId, setSubjectId] = useState('');
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState(today);
  const [marksObtained, setMarksObtained] = useState(85);
  const [maxMarks, setMaxMarks] = useState(100);
  const [gradeLabel, setGradeLabel] = useState('');
  const [notes, setNotes] = useState('');

  const sortedGrades = useMemo(
    () => [...grades].sort((a, b) => a.examDate.localeCompare(b.examDate)),
    [grades]
  );

  const chartData = useMemo(
    () =>
      sortedGrades.map((g) => ({
        name: g.examTitle.slice(0, 18),
        percent: Math.round((g.marksObtained / Math.max(1, g.maxMarks)) * 100),
      })),
    [sortedGrades]
  );

  const overallPercent = useMemo(() => {
    if (grades.length === 0) return 0;
    const sumPct = grades.reduce(
      (acc, g) => acc + (g.marksObtained / Math.max(1, g.maxMarks)) * 100,
      0
    );
    return Math.round(sumPct / grades.length);
  }, [grades]);

  const openCreate = () => {
    setEditing(null);
    setSubjectId(subjects[0]?.id || '__custom');
    setCustomSubjectName('');
    setExamTitle('');
    setExamDate(today);
    setMarksObtained(85);
    setMaxMarks(100);
    setGradeLabel('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (g: GradeRecord) => {
    setEditing(g);
    setSubjectId(g.subjectId || '__custom');
    setCustomSubjectName(g.subjectName);
    setExamTitle(g.examTitle);
    setExamDate(g.examDate);
    setMarksObtained(g.marksObtained);
    setMaxMarks(g.maxMarks);
    setGradeLabel(g.gradeLabel || '');
    setNotes(g.notes || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const matched = subjects.find((s) => s.id === subjectId);
    const resolvedName = matched ? matched.name : customSubjectName.trim();
    if (!resolvedName || !examTitle.trim()) return;

    if (editing) {
      await updateGrade({
        ...editing,
        subjectId: matched?.id || '',
        subjectName: resolvedName,
        examTitle,
        examDate,
        marksObtained,
        maxMarks,
        gradeLabel,
        notes,
      });
      addToast({ type: 'success', title: 'Exam grade updated' });
    } else {
      await addGrade({
        subjectId: matched?.id || '',
        subjectName: resolvedName,
        examTitle,
        examDate,
        marksObtained,
        maxMarks,
        gradeLabel,
        notes,
      });
      addToast({ type: 'success', title: 'Exam grade saved' });
    }
    setModalOpen(false);
  };

  return (
    <AppShell
      title="Marks & Grades"
      subtitle="Record test scores, internal assessments, and semester exam percentages."
      actions={
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Exam Result
        </Button>
      }
    >
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Average Score</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-neutral-950">
            {overallPercent}%
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Recorded Assessments</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-neutral-950">
            {grades.length}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Highest Percentage</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-emerald-700">
            {grades.length > 0
              ? `${Math.max(
                  ...grades.map((g) => Math.round((g.marksObtained / Math.max(1, g.maxMarks)) * 100))
                )}%`
              : '0%'}
          </p>
        </div>
      </div>

      {grades.length === 0 ? (
        <EmptyState
          icon={<Award className="h-5 w-5" />}
          title="No marks or grades logged yet"
          description="Record midterm scores, lab evaluations, and final exam marks to visualize score trends."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add First Result
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Score Percentage Trend
            </h2>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#737373' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#737373' }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="percent"
                    stroke="#2563EB"
                    strokeWidth={2}
                    dot={{ r: 4, fill: '#2563EB' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600">
                <tr>
                  <th className="px-4 py-3">Exam / Assessment</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Marks</th>
                  <th className="px-4 py-3 text-right">%</th>
                  <th className="px-4 py-3">Grade</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {[...sortedGrades].reverse().map((g) => {
                  const pct = Math.round((g.marksObtained / Math.max(1, g.maxMarks)) * 100);
                  return (
                    <tr key={g.id} className="hover:bg-neutral-50/70">
                      <td className="px-4 py-3 font-medium text-neutral-950">{g.examTitle}</td>
                      <td className="px-4 py-3 text-neutral-600">{g.subjectName}</td>
                      <td className="px-4 py-3 text-xs text-neutral-500">
                        {formatReadableDate(g.examDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-800">
                        {g.marksObtained}/{g.maxMarks}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-blue-700">
                        {pct}%
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-neutral-700">
                        {g.gradeLabel || '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(g)}
                          aria-label="Edit grade"
                          className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(g)}
                          aria-label="Delete grade"
                          className="ml-1 rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Exam Result' : 'Add Exam Result'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            <div>
              <label className={LABEL_CLASS}>Exam date</label>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {subjectId === '__custom' && (
            <div>
              <label className={LABEL_CLASS}>Subject name *</label>
              <input
                type="text"
                required
                value={customSubjectName}
                onChange={(e) => setCustomSubjectName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          )}

          <div>
            <label className={LABEL_CLASS}>Exam / Assessment title *</label>
            <input
              type="text"
              required
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              placeholder="e.g., Midterm Examination"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Marks obtained</label>
              <input
                type="number"
                min={0}
                step={0.5}
                required
                value={marksObtained}
                onChange={(e) => setMarksObtained(Number(e.target.value) || 0)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Maximum marks</label>
              <input
                type="number"
                min={1}
                step={0.5}
                required
                value={maxMarks}
                onChange={(e) => setMaxMarks(Number(e.target.value) || 100)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Letter grade (optional)</label>
              <input
                type="text"
                value={gradeLabel}
                onChange={(e) => setGradeLabel(e.target.value)}
                placeholder="A / A+"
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
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Save Result'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Grade Record"
        message={`Remove "${deleteTarget?.examTitle}"?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteGrade(deleteTarget.id);
          addToast({ type: 'info', title: 'Grade record deleted' });
        }}
      />
    </AppShell>
  );
}
