import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  ListChecks,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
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
  PriorityText,
} from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import { requestTopicExplanation } from '../services/aiService';
import type { DifficultyLevel, PriorityLevel, SyllabusTopic } from '../types/models';
import { formatReadableDate } from '../utils/date';

export function SyllabusPage() {
  const {
    subjects,
    topics,
    aiAvailable,
    addTopic,
    updateTopic,
    toggleTopicStatus,
    deleteTopic,
    addToast,
  } = useStudyPilot();

  const [subjectFilter, setSubjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SyllabusTopic | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SyllabusTopic | null>(null);

  const [subjectId, setSubjectId] = useState('');
  const [chapterName, setChapterName] = useState('');
  const [title, setTitle] = useState('');
  const [subtopicsInput, setSubtopicsInput] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState(45);
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('moderate');
  const [targetDate, setTargetDate] = useState('');
  const [markedForRevision, setMarkedForRevision] = useState(false);
  const [saving, setSaving] = useState(false);

  const [explainModal, setExplainModal] = useState<{
    topic: SyllabusTopic;
    loading: boolean;
    text: string;
    error: string;
  } | null>(null);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    return topics.filter((t) => {
      if (subjectFilter !== 'all' && t.subjectId !== subjectFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.chapterName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [topics, subjectFilter, statusFilter, search]);

  const completedCount = filteredTopics.filter((t) => t.status === 'completed').length;
  const pct = filteredTopics.length > 0 ? Math.round((completedCount / filteredTopics.length) * 100) : 0;

  const openCreate = () => {
    setEditing(null);
    setSubjectId(subjectFilter !== 'all' ? subjectFilter : subjects[0]?.id || '');
    setChapterName('Unit 1');
    setTitle('');
    setSubtopicsInput('');
    setEstimatedMinutes(45);
    setPriority('medium');
    setDifficulty('moderate');
    setTargetDate('');
    setMarkedForRevision(false);
    setModalOpen(true);
  };

  const openEdit = (topic: SyllabusTopic) => {
    setEditing(topic);
    setSubjectId(topic.subjectId);
    setChapterName(topic.chapterName);
    setTitle(topic.title);
    setSubtopicsInput((topic.subtopics || []).join(', '));
    setEstimatedMinutes(topic.estimatedMinutes);
    setPriority(topic.priority);
    setDifficulty(topic.difficulty);
    setTargetDate(topic.targetDate || '');
    setMarkedForRevision(topic.markedForRevision);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId || !title.trim()) return;
    const subtopics = subtopicsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setSaving(true);
    try {
      if (editing) {
        await updateTopic({
          ...editing,
          subjectId,
          chapterName,
          title,
          subtopics,
          estimatedMinutes,
          priority,
          difficulty,
          targetDate,
          markedForRevision,
        });
        addToast({ type: 'success', title: 'Topic updated' });
      } else {
        await addTopic({
          subjectId,
          chapterName,
          title,
          subtopics,
          estimatedMinutes,
          priority,
          difficulty,
          targetDate,
          status: 'pending',
          markedForRevision,
          revisionStage: 0,
        });
        addToast({ type: 'success', title: 'Topic added to syllabus' });
      }
      setModalOpen(false);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not save topic',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRevision = async (topic: SyllabusTopic) => {
    await updateTopic({
      ...topic,
      markedForRevision: !topic.markedForRevision,
    });
  };

  const handleExplain = async (topic: SyllabusTopic) => {
    const subj = subjectMap.get(topic.subjectId);
    setExplainModal({ topic, loading: true, text: '', error: '' });
    try {
      const text = await requestTopicExplanation({
        topic: topic.title,
        subject: subj?.name,
        context: topic.subtopics?.join(', '),
      });
      setExplainModal({ topic, loading: false, text, error: '' });
    } catch (err) {
      setExplainModal({
        topic,
        loading: false,
        text: '',
        error: err instanceof Error ? err.message : 'Unable to generate explanation.',
      });
    }
  };

  return (
    <AppShell
      title="Syllabus Manager"
      subtitle="Organize chapters, subtopics, estimated study times, and revision flags."
      actions={
        <Button onClick={openCreate} disabled={subjects.length === 0}>
          <Plus className="h-4 w-4" />
          Add Topic
        </Button>
      }
    >
      {subjects.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-5 w-5" />}
          title="Add a subject before creating syllabus topics"
          description="Syllabus topics belong to a subject. Create your first subject to start mapping chapters."
          action={
            <Link
              to="/subjects"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Go to My Subjects
            </Link>
          }
        />
      ) : (
        <>
          <div className="mb-5 flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800"
              >
                <option value="all">All Subjects ({subjects.length})</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'pending' | 'completed')}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
              </select>

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chapter or topic..."
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-900 placeholder:text-neutral-400"
              />
            </div>

            <div className="flex items-center gap-3 text-xs text-neutral-600">
              <span className="tabular-nums font-medium">
                {completedCount}/{filteredTopics.length} completed ({pct}%)
              </span>
            </div>
          </div>

          {filteredTopics.length === 0 ? (
            <EmptyState
              icon={<ListChecks className="h-5 w-5" />}
              title="No syllabus topics match your filters"
              description="Add chapters and topics to track syllabus completion and feed the Smart Study Planner."
              action={
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  Add Topic
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
              {filteredTopics.map((topic) => {
                const subj = subjectMap.get(topic.subjectId);
                const done = topic.status === 'completed';
                return (
                  <div
                    key={topic.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleTopicStatus(topic)}
                        aria-label={done ? 'Mark topic pending' : 'Mark topic completed'}
                        className="mt-0.5 shrink-0 cursor-pointer"
                      >
                        {done ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        ) : (
                          <Circle className="h-5 w-5 text-neutral-300 hover:text-blue-600" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold ${
                            done ? 'line-through text-neutral-400' : 'text-neutral-950'
                          }`}
                        >
                          {topic.title}
                        </p>
                        <p className="mt-0.5 text-xs text-neutral-500">
                          {subj?.name || 'Subject'} · {topic.chapterName} ·{' '}
                          <span className="tabular-nums">{topic.estimatedMinutes} min</span> ·{' '}
                          <span className="capitalize">{topic.difficulty}</span> ·{' '}
                          <PriorityText priority={topic.priority} />
                          {topic.targetDate ? ` · Target ${formatReadableDate(topic.targetDate)}` : ''}
                        </p>
                        {topic.subtopics && topic.subtopics.length > 0 && (
                          <p className="mt-1 text-xs text-neutral-500">
                            Subtopics: {topic.subtopics.join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleToggleRevision(topic)}
                        title="Flag for Revision Center"
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          topic.markedForRevision
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                        }`}
                      >
                        <RefreshCw className="h-3 w-3" />
                        {topic.markedForRevision ? 'Revision On' : 'Revise'}
                      </button>

                      {aiAvailable && (
                        <button
                          type="button"
                          onClick={() => handleExplain(topic)}
                          className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3 text-blue-600" />
                          Explain
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEdit(topic)}
                        aria-label={`Edit ${topic.title}`}
                        className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(topic)}
                        aria-label={`Delete ${topic.title}`}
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
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Syllabus Topic' : 'Add Syllabus Topic'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Subject *</label>
              <select
                required
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className={INPUT_CLASS}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Chapter / Unit *</label>
              <input
                type="text"
                required
                value={chapterName}
                onChange={(e) => setChapterName(e.target.value)}
                placeholder="e.g., Chapter 3: Trees"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Topic title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., AVL & Red-Black Tree Rotations"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Subtopics (comma-separated, optional)</label>
            <input
              type="text"
              value={subtopicsInput}
              onChange={(e) => setSubtopicsInput(e.target.value)}
              placeholder="Balance factor, LL rotation, Deletion cases"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className={LABEL_CLASS}>Est. minutes</label>
              <input
                type="number"
                min={5}
                max={600}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value) || 45)}
                className={INPUT_CLASS}
              />
            </div>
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
              <label className={LABEL_CLASS}>Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className={INPUT_CLASS}
              >
                <option value="easy">Easy</option>
                <option value="moderate">Moderate</option>
                <option value="hard">Hard (+20% buffer)</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Target date</label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer">
            <input
              type="checkbox"
              checked={markedForRevision}
              onChange={(e) => setMarkedForRevision(e.target.checked)}
              className="h-4 w-4 rounded border-neutral-300 text-blue-600"
            />
            Mark for Spaced Revision Center
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Topic' : 'Add Topic'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(explainModal)}
        onClose={() => setExplainModal(null)}
        title={explainModal ? `Concept Explanation: ${explainModal.topic.title}` : ''}
      >
        {explainModal?.loading ? (
          <p className="py-6 text-sm text-neutral-500">Generating structured study explanation...</p>
        ) : explainModal?.error ? (
          <p className="text-sm text-rose-700">{explainModal.error}</p>
        ) : (
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">
            {explainModal?.text}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Syllabus Topic"
        message={`Remove "${deleteTarget?.title}" from your syllabus?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteTopic(deleteTarget.id);
          addToast({ type: 'info', title: 'Topic removed' });
        }}
      />
    </AppShell>
  );
}
