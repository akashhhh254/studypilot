import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Play,
  Plus,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  Button,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
} from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import { requestGeneratedQuiz } from '../services/aiService';
import type { QuizRecord } from '../types/models';

export function QuizPage() {
  const {
    subjects,
    quizzes,
    quizAttempts,
    aiAvailable,
    addQuizQuestion,
    addQuizQuestionsBatch,
    deleteQuizQuestion,
    recordQuizAttempt,
    addToast,
  } = useStudyPilot();

  const [subjectFilter, setSubjectFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);

  // Create MCQ form
  const [qSubjectId, setQSubjectId] = useState('');
  const [qTopic, setQTopic] = useState('');
  const [qPrompt, setQPrompt] = useState('');
  const [opt0, setOpt0] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [correctIndex, setCorrectIndex] = useState(0);
  const [explanation, setExplanation] = useState('');

  // AI generator state
  const [aiTopic, setAiTopic] = useState('');
  const [aiSubjectId, setAiSubjectId] = useState('');
  const [aiCount, setAiCount] = useState(5);
  const [aiLoading, setAiLoading] = useState(false);

  // Active Quiz Session state
  const [activeQuiz, setActiveQuiz] = useState<QuizRecord[] | null>(null);
  const [quizTopicLabel, setQuizTopicLabel] = useState('');
  const [quizSubjectId, setQuizSubjectId] = useState('');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedResult, setSubmittedResult] = useState<{
    correct: number;
    total: number;
    percent: number;
  } | null>(null);
  const [quizStartedAt, setQuizStartedAt] = useState<number>(0);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const filteredQuizzes = useMemo(() => {
    if (subjectFilter === 'all') return quizzes;
    return quizzes.filter((q) => q.subjectId === subjectFilter);
  }, [quizzes, subjectFilter]);

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const options = [opt0.trim(), opt1.trim(), opt2.trim(), opt3.trim()];
    if (!qTopic.trim() || !qPrompt.trim() || options.some((o) => !o)) {
      addToast({ type: 'error', title: 'Fill out topic, question, and all 4 options.' });
      return;
    }
    await addQuizQuestion({
      subjectId: qSubjectId,
      topicName: qTopic,
      question: qPrompt,
      options,
      correctIndex,
      explanation,
    });
    addToast({ type: 'success', title: 'Question added to quiz bank' });
    setCreateOpen(false);
    setQPrompt('');
    setOpt0('');
    setOpt1('');
    setOpt2('');
    setOpt3('');
    setExplanation('');
  };

  const handleGenerateAiQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim()) return;
    setAiLoading(true);
    try {
      const subjName = aiSubjectId ? subjectMap.get(aiSubjectId)?.name : undefined;
      const generated = await requestGeneratedQuiz({
        topic: aiTopic,
        subject: subjName,
        count: aiCount,
      });
      await addQuizQuestionsBatch(
        generated.map((item) => ({
          subjectId: aiSubjectId,
          topicName: aiTopic,
          question: item.question,
          options: item.options.slice(0, 4),
          correctIndex: item.correctIndex,
          explanation: item.explanation,
        }))
      );
      addToast({ type: 'success', title: `Added ${generated.length} generated questions` });
      setAiModalOpen(false);
      setAiTopic('');
    } catch (err) {
      addToast({
        type: 'error',
        title: 'AI quiz generation failed',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setAiLoading(false);
    }
  };

  const startPractice = () => {
    if (filteredQuizzes.length === 0) return;
    setActiveQuiz(filteredQuizzes.slice(0, 15));
    setQuizSubjectId(subjectFilter === 'all' ? '' : subjectFilter);
    setQuizTopicLabel(
      subjectFilter === 'all'
        ? 'Mixed Topics Practice'
        : subjectMap.get(subjectFilter)?.name || 'Subject Practice'
    );
    setAnswers({});
    setSubmittedResult(null);
    setQuizStartedAt(Date.now());
  };

  const submitPractice = async () => {
    if (!activeQuiz) return;
    let correct = 0;
    for (const q of activeQuiz) {
      if (answers[q.id] === q.correctIndex) correct += 1;
    }
    const total = activeQuiz.length;
    const percent = Math.round((correct / total) * 100);
    const durationSeconds = Math.max(1, Math.round((Date.now() - quizStartedAt) / 1000));
    setSubmittedResult({ correct, total, percent });

    await recordQuizAttempt({
      subjectId: quizSubjectId,
      topicName: quizTopicLabel,
      totalQuestions: total,
      correctCount: correct,
      scorePercent: percent,
      durationSeconds,
    });
    addToast({ type: 'success', title: `Quiz scored: ${percent}% (${correct}/${total})` });
  };

  const avgScore = useMemo(() => {
    if (quizAttempts.length === 0) return 0;
    return Math.round(
      quizAttempts.reduce((acc, a) => acc + a.scorePercent, 0) / quizAttempts.length
    );
  }, [quizAttempts]);

  return (
    <AppShell
      title="Quizzes & Practice"
      subtitle="Build multiple-choice question banks, run timed practice sets, and review performance."
      actions={
        <>
          {aiAvailable && (
            <Button variant="secondary" onClick={() => setAiModalOpen(true)}>
              <Sparkles className="h-4 w-4 text-blue-600" />
              AI Generate MCQs
            </Button>
          )}
          <Button variant="secondary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Question
          </Button>
          <Button onClick={startPractice} disabled={filteredQuizzes.length === 0}>
            <Play className="h-4 w-4" />
            Start Practice ({filteredQuizzes.length})
          </Button>
        </>
      }
    >
      {activeQuiz ? (
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-5">
            <div>
              <h2 className="font-display text-lg font-bold text-neutral-950">{quizTopicLabel}</h2>
              <p className="text-xs text-neutral-500">
                {activeQuiz.length} questions
                {submittedResult ? ` · Final score: ${submittedResult.percent}%` : ''}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setActiveQuiz(null)}>
              Exit Practice
            </Button>
          </div>

          {activeQuiz.map((q, idx) => {
            const chosen = answers[q.id];
            return (
              <div key={q.id} className="rounded-xl border border-neutral-200 bg-white p-5">
                <p className="text-xs font-medium text-neutral-500">
                  Question {idx + 1} · {q.topicName}
                </p>
                <p className="mt-1.5 text-sm font-semibold text-neutral-950">{q.question}</p>

                <div className="mt-4 space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const isChosen = chosen === optIdx;
                    const isCorrect = q.correctIndex === optIdx;
                    let cls = 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50';
                    if (submittedResult) {
                      if (isCorrect) cls = 'border-emerald-300 bg-emerald-50 text-emerald-900';
                      else if (isChosen) cls = 'border-rose-300 bg-rose-50 text-rose-900';
                    } else if (isChosen) {
                      cls = 'border-blue-600 bg-blue-50/70 text-blue-900';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={Boolean(submittedResult)}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={`flex w-full items-center justify-between rounded-lg border px-4 py-2.5 text-left text-sm cursor-pointer ${cls}`}
                      >
                        <span>{opt}</span>
                        {submittedResult && isCorrect && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        )}
                        {submittedResult && !isCorrect && isChosen && (
                          <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {submittedResult && q.explanation && (
                  <p className="mt-3 rounded-lg bg-neutral-50 p-3 text-xs text-neutral-700">
                    <strong>Explanation:</strong> {q.explanation}
                  </p>
                )}
              </div>
            );
          })}

          {!submittedResult ? (
            <div className="flex justify-end">
              <Button onClick={submitPractice}>Submit & Score Quiz</Button>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-semibold text-neutral-950">
                Score: {submittedResult.correct}/{submittedResult.total} ({submittedResult.percent}%)
              </p>
              <Button onClick={() => setActiveQuiz(null)}>Back to Quiz Bank</Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4">
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800"
              >
                <option value="all">All Subjects ({quizzes.length} questions)</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <span className="text-xs text-neutral-500 tabular-nums">
                {filteredQuizzes.length} questions ready
              </span>
            </div>

            {filteredQuizzes.length === 0 ? (
              <EmptyState
                icon={<HelpCircle className="h-5 w-5" />}
                title="No practice questions yet"
                description="Add your own 4-option MCQs for upcoming exams or generate topic questions."
                action={
                  <Button onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Create First Question
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
                {filteredQuizzes.map((q) => {
                  const subj = q.subjectId ? subjectMap.get(q.subjectId) : undefined;
                  return (
                    <div key={q.id} className="flex items-start justify-between gap-3 p-4">
                      <div>
                        <p className="text-xs text-neutral-500">
                          {subj ? `${subj.name} · ` : ''}
                          {q.topicName}
                        </p>
                        <p className="mt-1 text-sm font-medium text-neutral-950">{q.question}</p>
                        <p className="mt-1 text-xs text-emerald-700">
                          Answer: {q.options[q.correctIndex]}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteQuizQuestion(q.id)}
                        aria-label="Delete question"
                        className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <p className="text-xs font-medium text-neutral-500">Average Practice Score</p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums text-neutral-950">
                {avgScore}%
              </p>
              <p className="mt-1 text-xs text-neutral-500 tabular-nums">
                Across {quizAttempts.length} completed {quizAttempts.length === 1 ? 'attempt' : 'attempts'}
              </p>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <h3 className="font-display text-base font-semibold text-neutral-950">
                Recent Attempts
              </h3>
              {quizAttempts.length === 0 ? (
                <p className="mt-4 text-xs text-neutral-500">No quiz attempts recorded yet.</p>
              ) : (
                <div className="mt-3 divide-y divide-neutral-100">
                  {quizAttempts.slice(0, 8).map((att) => (
                    <div key={att.id} className="flex items-center justify-between py-2.5 text-xs">
                      <div>
                        <p className="font-medium text-neutral-900">{att.topicName}</p>
                        <p className="text-neutral-500 tabular-nums">
                          {att.correctCount}/{att.totalQuestions} correct · {att.durationSeconds}s
                        </p>
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-blue-700">
                        {att.scorePercent}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Practice Question">
        <form onSubmit={handleAddQuestion} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Subject</label>
              <select
                value={qSubjectId}
                onChange={(e) => setQSubjectId(e.target.value)}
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
              <label className={LABEL_CLASS}>Topic *</label>
              <input
                type="text"
                required
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
                placeholder="e.g., Process Synchronization"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Question *</label>
            <textarea
              rows={2}
              required
              value={qPrompt}
              onChange={(e) => setQPrompt(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Option A *</label>
              <input type="text" required value={opt0} onChange={(e) => setOpt0(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Option B *</label>
              <input type="text" required value={opt1} onChange={(e) => setOpt1(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Option C *</label>
              <input type="text" required value={opt2} onChange={(e) => setOpt2(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Option D *</label>
              <input type="text" required value={opt3} onChange={(e) => setOpt3(e.target.value)} className={INPUT_CLASS} />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Correct Option</label>
            <select
              value={correctIndex}
              onChange={(e) => setCorrectIndex(Number(e.target.value))}
              className={INPUT_CLASS}
            >
              <option value={0}>Option A</option>
              <option value={1}>Option B</option>
              <option value={2}>Option C</option>
              <option value={3}>Option D</option>
            </select>
          </div>

          <div>
            <label className={LABEL_CLASS}>Explanation (optional)</label>
            <input
              type="text"
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Question</Button>
          </div>
        </form>
      </Modal>

      <Modal open={aiModalOpen} onClose={() => setAiModalOpen(false)} title="AI MCQ Generator">
        <form onSubmit={handleGenerateAiQuiz} className="space-y-4">
          <div>
            <label className={LABEL_CLASS}>Subject</label>
            <select
              value={aiSubjectId}
              onChange={(e) => setAiSubjectId(e.target.value)}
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
            <label className={LABEL_CLASS}>Topic *</label>
            <input
              type="text"
              required
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              placeholder="e.g., B-Trees & Indexing"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Number of questions</label>
            <input
              type="number"
              min={1}
              max={10}
              value={aiCount}
              onChange={(e) => setAiCount(Number(e.target.value) || 5)}
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAiModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={aiLoading}>
              {aiLoading ? 'Generating...' : 'Generate Questions'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
