import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Layers, Plus, RefreshCw, RotateCw, Trash2 } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  Button,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
} from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import type { Flashcard, SyllabusTopic } from '../types/models';
import { addDays, formatLocalDate, formatReadableDate } from '../utils/date';

const SPACED_INTERVAL_DAYS = [1, 3, 7, 14, 30];

export function RevisionPage() {
  const {
    subjects,
    topics,
    flashcards,
    updateTopic,
    addFlashcard,
    updateFlashcard,
    deleteFlashcard,
    addToast,
  } = useStudyPilot();

  const today = formatLocalDate();
  const [tab, setTab] = useState<'topics' | 'flashcards'>('topics');
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [cardSubjectId, setCardSubjectId] = useState('');
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');

  // Active Recall Flip Study state
  const [studyIndex, setStudyIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const revisionTopics = useMemo(
    () =>
      topics
        .filter((t) => t.markedForRevision)
        .sort((a, b) => (a.nextRevisionDate || today).localeCompare(b.nextRevisionDate || today)),
    [topics, today]
  );

  const dueRevisionTopics = revisionTopics.filter(
    (t) => !t.nextRevisionDate || t.nextRevisionDate <= today
  );

  const dueFlashcards = useMemo(
    () =>
      flashcards
        .filter((c) => c.nextReviewDate <= today)
        .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate)),
    [flashcards, today]
  );

  const activeDeck = dueFlashcards.length > 0 ? dueFlashcards : flashcards;
  const currentCard: Flashcard | undefined = activeDeck[studyIndex % Math.max(1, activeDeck.length)];

  const handleCompleteRevision = async (topic: SyllabusTopic) => {
    const nextStage = Math.min(SPACED_INTERVAL_DAYS.length, topic.revisionStage + 1);
    const intervalDays = SPACED_INTERVAL_DAYS[Math.min(nextStage - 1, SPACED_INTERVAL_DAYS.length - 1)];
    const nextDate = addDays(today, intervalDays);

    await updateTopic({
      ...topic,
      revisionStage: nextStage,
      lastRevisedAt: today,
      nextRevisionDate: nextDate,
    });
    addToast({
      type: 'success',
      title: 'Revision logged',
      description: `Next review scheduled in ${intervalDays} day(s) (${formatReadableDate(nextDate)}).`,
    });
  };

  const handleCreateCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardFront.trim() || !cardBack.trim()) return;
    await addFlashcard({
      subjectId: cardSubjectId,
      front: cardFront,
      back: cardBack,
      nextReviewDate: today,
      confidence: 'good',
    });
    addToast({ type: 'success', title: 'Flashcard created' });
    setCardFront('');
    setCardBack('');
    setCardModalOpen(false);
  };

  const handleRateCard = async (card: Flashcard, confidence: 'hard' | 'good' | 'easy') => {
    const offset = confidence === 'hard' ? 1 : confidence === 'good' ? 3 : 7;
    await updateFlashcard({
      ...card,
      confidence,
      nextReviewDate: addDays(today, offset),
    });
    setFlipped(false);
    setStudyIndex((i) => i + 1);
  };

  return (
    <AppShell
      title="Revision Center"
      subtitle="Spaced-repetition topic reviews (1d → 3d → 7d → 14d → 30d) and active-recall flashcards."
      actions={
        <Button onClick={() => setCardModalOpen(true)}>
          <Plus className="h-4 w-4" />
          New Flashcard
        </Button>
      }
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-neutral-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('topics')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'topics' ? 'bg-blue-600 text-white' : 'text-neutral-600'
            }`}
          >
            Spaced Revision Topics ({dueRevisionTopics.length} due)
          </button>
          <button
            type="button"
            onClick={() => setTab('flashcards')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'flashcards' ? 'bg-blue-600 text-white' : 'text-neutral-600'
            }`}
          >
            Flashcards ({flashcards.length})
          </button>
        </div>
      </div>

      {tab === 'topics' ? (
        revisionTopics.length === 0 ? (
          <EmptyState
            icon={<RefreshCw className="h-5 w-5" />}
            title="No topics flagged for revision"
            description="Open Syllabus Manager and click 'Revise' on important or difficult chapters to track spaced reviews here."
            action={
              <Link
                to="/syllabus"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Open Syllabus Manager
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
            {revisionTopics.map((topic) => {
              const subj = subjectMap.get(topic.subjectId);
              const isDue = !topic.nextRevisionDate || topic.nextRevisionDate <= today;
              return (
                <div
                  key={topic.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-neutral-950">{topic.title}</span>
                      {isDue && (
                        <span className="text-xs font-medium text-blue-600">· Due today</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {subj?.name || 'Subject'} · {topic.chapterName} · Stage{' '}
                      <span className="font-mono tabular-nums">{topic.revisionStage}/5</span>
                      {topic.nextRevisionDate
                        ? ` · Next review ${formatReadableDate(topic.nextRevisionDate)}`
                        : ' · Ready for first review'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <Button size="sm" onClick={() => handleCompleteRevision(topic)}>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Revised
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => updateTopic({ ...topic, markedForRevision: false })}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : flashcards.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="No flashcards yet"
          description="Create question-and-answer flashcards for definitions, formulas, and key concepts."
          action={
            <Button onClick={() => setCardModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Create First Flashcard
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {currentCard && (
              <div className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8">
                <div className="flex items-center justify-between text-xs text-neutral-500">
                  <span>
                    {currentCard.subjectId && subjectMap.get(currentCard.subjectId)?.name
                      ? subjectMap.get(currentCard.subjectId)?.name
                      : 'General Flashcard'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {(studyIndex % activeDeck.length) + 1} / {activeDeck.length}
                  </span>
                </div>

                <div
                  onClick={() => setFlipped(!flipped)}
                  className="mt-5 flex min-h-52 flex-col items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50/50 p-6 text-center cursor-pointer"
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    {flipped ? 'Answer' : 'Prompt'}
                  </span>
                  <p className="mt-3 text-base font-medium leading-relaxed text-neutral-950 whitespace-pre-wrap">
                    {flipped ? currentCard.back : currentCard.front}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <Button variant="secondary" size="sm" onClick={() => setFlipped(!flipped)}>
                    <RotateCw className="h-3.5 w-3.5" />
                    {flipped ? 'Show Prompt' : 'Reveal Answer'}
                  </Button>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleRateCard(currentCard, 'hard')}
                    >
                      Hard (1d)
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleRateCard(currentCard, 'good')}
                    >
                      Good (3d)
                    </Button>
                    <Button size="sm" onClick={() => handleRateCard(currentCard, 'easy')}>
                      Easy (7d)
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-5 lg:col-span-5">
            <h3 className="font-display text-base font-semibold text-neutral-950">
              All Flashcards ({flashcards.length})
            </h3>
            <div className="mt-3 max-h-96 divide-y divide-neutral-100 overflow-y-auto">
              {flashcards.map((c) => (
                <div key={c.id} className="flex items-start justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-neutral-950">{c.front}</p>
                    <p className="truncate text-xs text-neutral-500">
                      Next review {formatReadableDate(c.nextReviewDate)} · {c.confidence}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteFlashcard(c.id)}
                    aria-label="Delete flashcard"
                    className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Modal open={cardModalOpen} onClose={() => setCardModalOpen(false)} title="Create Flashcard">
        <form onSubmit={handleCreateCard} className="space-y-4">
          <div>
            <label className={LABEL_CLASS}>Subject (optional)</label>
            <select
              value={cardSubjectId}
              onChange={(e) => setCardSubjectId(e.target.value)}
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
            <label className={LABEL_CLASS}>Front (Question / Concept) *</label>
            <textarea
              rows={2}
              required
              value={cardFront}
              onChange={(e) => setCardFront(e.target.value)}
              placeholder="e.g., What is Amdahl's Law?"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Back (Answer / Formula) *</label>
            <textarea
              rows={3}
              required
              value={cardBack}
              onChange={(e) => setCardBack(e.target.value)}
              placeholder="Formula and concise explanation"
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCardModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Flashcard</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
