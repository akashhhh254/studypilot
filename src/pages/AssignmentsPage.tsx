import { useMemo, useState } from 'react';
import { CheckCircle2, CheckSquare, Circle, Pencil, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
  PriorityText,
  StatusIndicator,
} from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import type { AssignmentStatus, AssignmentTask, PriorityLevel } from '../types/models';
import { addDays, formatLocalDate, formatReadableDate } from '../utils/date';

export function AssignmentsPage() {
  const { subjects, tasks, addTask, updateTask, deleteTask, addToast } = useStudyPilot();
  const today = formatLocalDate();

  const [statusFilter, setStatusFilter] = useState<'all' | AssignmentStatus | 'overdue'>('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AssignmentTask | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AssignmentTask | null>(null);

  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [dueDate, setDueDate] = useState(addDays(today, 3));
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [status, setStatus] = useState<AssignmentStatus>('pending');
  const [description, setDescription] = useState('');

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...tasks]
      .filter((t) => {
        if (subjectFilter !== 'all' && t.subjectId !== subjectFilter) return false;
        if (statusFilter === 'overdue') {
          if (t.status === 'completed' || t.dueDate >= today) return false;
        } else if (statusFilter !== 'all' && t.status !== statusFilter) {
          return false;
        }
        if (q && !t.title.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [tasks, subjectFilter, statusFilter, search, today]);

  const overdueCount = tasks.filter((t) => t.status !== 'completed' && t.dueDate < today).length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setSubjectId(subjects[0]?.id || '');
    setDueDate(addDays(today, 3));
    setPriority('medium');
    setStatus('pending');
    setDescription('');
    setModalOpen(true);
  };

  const openEdit = (task: AssignmentTask) => {
    setEditing(task);
    setTitle(task.title);
    setSubjectId(task.subjectId || '');
    setDueDate(task.dueDate);
    setPriority(task.priority);
    setStatus(task.status);
    setDescription(task.description || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editing) {
      await updateTask({
        ...editing,
        title,
        subjectId,
        dueDate,
        priority,
        status,
        description,
      });
      addToast({ type: 'success', title: 'Assignment updated' });
    } else {
      await addTask({
        title,
        subjectId,
        dueDate,
        priority,
        status,
        description,
      });
      addToast({ type: 'success', title: 'Assignment added' });
    }
    setModalOpen(false);
  };

  const toggleDone = async (task: AssignmentTask) => {
    const next: AssignmentStatus = task.status === 'completed' ? 'pending' : 'completed';
    await updateTask({
      ...task,
      status: next,
      completedAt: next === 'completed' ? new Date().toISOString() : '',
    });
  };

  return (
    <AppShell
      title="Assignments & Deadlines"
      subtitle="Track homework, lab submissions, projects, and overdue warnings."
      actions={
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Assignment
        </Button>
      }
    >
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs text-neutral-500">Pending & In Progress</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-950">
            {tasks.length - completedCount}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs text-neutral-500">Overdue</p>
          <p
            className={`mt-1 font-display text-2xl font-bold tabular-nums ${
              overdueCount > 0 ? 'text-rose-600' : 'text-neutral-950'
            }`}
          >
            {overdueCount}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs text-neutral-500">Completed</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-700">
            {completedCount}
          </p>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | AssignmentStatus | 'overdue')
            }
            className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="overdue">Overdue</option>
            <option value="completed">Completed</option>
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assignments..."
            className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-900 placeholder:text-neutral-400"
          />
        </div>
      </div>

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="No assignments found"
          description="Add upcoming assignments, lab reports, or exam prep deadlines to stay ahead."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Assignment
            </Button>
          }
        />
      ) : (
        <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
          {filteredTasks.map((task) => {
            const subj = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
            const overdue = task.status !== 'completed' && task.dueDate < today;
            const displayStatus = overdue ? 'overdue' : task.status;

            return (
              <div
                key={task.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleDone(task)}
                    aria-label="Toggle assignment completion"
                    className="mt-0.5 shrink-0 cursor-pointer"
                  >
                    {task.status === 'completed' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Circle className="h-5 w-5 text-neutral-300 hover:text-blue-600" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold ${
                        task.status === 'completed'
                          ? 'line-through text-neutral-400'
                          : 'text-neutral-950'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {subj ? `${subj.name} · ` : ''}
                      Due {formatReadableDate(task.dueDate)} · <PriorityText priority={task.priority} />
                    </p>
                    {task.description && (
                      <p className="mt-1 text-xs text-neutral-500">{task.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center">
                  <StatusIndicator status={displayStatus} />
                  <button
                    type="button"
                    onClick={() => openEdit(task)}
                    aria-label={`Edit ${task.title}`}
                    className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(task)}
                    aria-label={`Delete ${task.title}`}
                    className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Assignment' : 'New Assignment'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={LABEL_CLASS}>Assignment title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Compiler Lab Assignment 2"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Subject</label>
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
            <div>
              <label className={LABEL_CLASS}>Due date *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              <label className={LABEL_CLASS}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
                className={INPUT_CLASS}
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Details (optional)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Submission instructions or rubric notes"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Add Assignment'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Assignment"
        message={`Delete "${deleteTarget?.title}"?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteTask(deleteTarget.id);
          addToast({ type: 'info', title: 'Assignment deleted' });
        }}
      />
    </AppShell>
  );
}
