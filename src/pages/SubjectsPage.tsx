import { useMemo, useState } from 'react';
import { BookOpen, Calendar, Pencil, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
  PriorityText,
  SUBJECT_COLOR_CLASSES,
} from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import type { PriorityLevel, Subject, SubjectColorToken } from '../types/models';
import { formatReadableDate } from '../utils/date';

const COLOR_OPTIONS: SubjectColorToken[] = ['blue', 'emerald', 'indigo', 'amber', 'rose', 'teal', 'slate'];

export function SubjectsPage() {
  const { subjects, topics, addSubject, updateSubject, deleteSubject, addToast } = useStudyPilot();

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'examDate' | 'priority'>('name');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [goal, setGoal] = useState('');
  const [colorToken, setColorToken] = useState<SubjectColorToken>('blue');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [examDate, setExamDate] = useState('');
  const [targetHours, setTargetHours] = useState(20);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCode('');
    setDescription('');
    setGoal('');
    setColorToken('blue');
    setPriority('medium');
    setExamDate('');
    setTargetHours(20);
    setModalOpen(true);
  };

  const openEdit = (subj: Subject) => {
    setEditing(subj);
    setName(subj.name);
    setCode(subj.code || '');
    setDescription(subj.description || '');
    setGoal(subj.goal || '');
    setColorToken(subj.colorToken);
    setPriority(subj.priority);
    setExamDate(subj.examDate || '');
    setTargetHours(subj.targetHours);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await updateSubject({
          ...editing,
          name,
          code,
          description,
          goal,
          colorToken,
          priority,
          examDate,
          targetHours,
        });
        addToast({ type: 'success', title: 'Subject updated' });
      } else {
        await addSubject({
          name,
          code,
          description,
          goal,
          colorToken,
          iconName: 'BookOpen',
          priority,
          examDate,
          targetHours,
        });
        addToast({ type: 'success', title: 'Subject added' });
      }
      setModalOpen(false);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not save subject',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = subjects.filter(
      (s) => s.name.toLowerCase().includes(q) || (s.code || '').toLowerCase().includes(q)
    );
    const pOrder: Record<PriorityLevel, number> = { high: 0, medium: 1, low: 2 };
    return [...list].sort((a, b) => {
      if (sortBy === 'examDate') {
        return (a.examDate || '9999-12-31').localeCompare(b.examDate || '9999-12-31');
      }
      if (sortBy === 'priority') {
        return pOrder[a.priority] - pOrder[b.priority];
      }
      return a.name.localeCompare(b.name);
    });
  }, [subjects, search, sortBy]);

  return (
    <AppShell
      title="My Subjects"
      subtitle="Manage courses, target hours, exam dates, and syllabus completion."
      actions={
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Subject
        </Button>
      }
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by subject name or course code..."
          className={`${INPUT_CLASS} sm:max-w-xs`}
        />
        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-500">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'examDate' | 'priority')}
            className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800"
          >
            <option value="name">Name (A–Z)</option>
            <option value="examDate">Exam Date</option>
            <option value="priority">Priority</option>
          </select>
        </div>
      </div>

      {filteredSubjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={subjects.length === 0 ? 'No subjects yet' : 'No matching subjects'}
          description={
            subjects.length === 0
              ? 'Add your academic courses or exam subjects to start building your syllabus and study schedule.'
              : 'Try a different search filter.'
          }
          action={
            subjects.length === 0 ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add First Subject
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredSubjects.map((subj) => {
            const subTopics = topics.filter((t) => t.subjectId === subj.id);
            const doneCount = subTopics.filter((t) => t.status === 'completed').length;
            const pct = subTopics.length > 0 ? Math.round((doneCount / subTopics.length) * 100) : 0;
            const color = SUBJECT_COLOR_CLASSES[subj.colorToken] ?? SUBJECT_COLOR_CLASSES.blue;

            return (
              <div
                key={subj.id}
                className="flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`h-3 w-3 shrink-0 rounded-full ${color.dot}`} />
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-base font-semibold text-neutral-950">
                          {subj.name}
                        </h3>
                        <p className="text-xs text-neutral-500">
                          {subj.code ? `${subj.code} · ` : ''}
                          <PriorityText priority={subj.priority} />
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(subj)}
                        aria-label={`Edit ${subj.name}`}
                        className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(subj)}
                        aria-label={`Delete ${subj.name}`}
                        className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {subj.description && (
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-neutral-600">
                      {subj.description}
                    </p>
                  )}
                  {subj.goal && (
                    <p className="mt-2 text-xs text-neutral-500">
                      <span className="font-medium text-neutral-700">Goal:</span> {subj.goal}
                    </p>
                  )}
                </div>

                <div className="mt-5 border-t border-neutral-100 pt-4">
                  <div className="flex items-center justify-between text-xs text-neutral-600">
                    <span>Syllabus progress</span>
                    <span className="font-mono tabular-nums">
                      {doneCount}/{subTopics.length} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div className={`h-full rounded-full ${color.dot}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-neutral-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {subj.examDate ? formatReadableDate(subj.examDate) : 'No exam date'}
                    </span>
                    <span className="tabular-nums">{subj.targetHours}h target</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Subject' : 'Add New Subject'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Subject name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Operating Systems"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Course code</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CS304"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className={INPUT_CLASS}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Exam date</label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Target hours</label>
              <input
                type="number"
                min={1}
                max={500}
                value={targetHours}
                onChange={(e) => setTargetHours(Number(e.target.value) || 20)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Color marker</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((token) => (
                <button
                  key={token}
                  type="button"
                  onClick={() => setColorToken(token)}
                  aria-label={`Select ${token} color`}
                  className={`flex h-7 w-7 items-center justify-center rounded-full border cursor-pointer ${
                    colorToken === token ? 'border-neutral-950 ring-2 ring-blue-600/25' : 'border-neutral-200'
                  }`}
                >
                  <span className={`h-4 w-4 rounded-full ${SUBJECT_COLOR_CLASSES[token].dot}`} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Study goal (optional)</label>
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g., Master CPU scheduling & memory paging"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Description / syllabus notes (optional)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Key units or textbook reference"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Subject'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Subject"
        message={`Deleting "${deleteTarget?.name}" will also remove its syllabus topics and scheduled study sessions.`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteSubject(deleteTarget.id);
          addToast({ type: 'info', title: 'Subject deleted' });
        }}
      />
    </AppShell>
  );
}
