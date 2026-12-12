import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eraser,
  Flag,
  Import,
  Pencil,
  Play,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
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
import type {
  DifficultyLevel,
  MockAnswerEntry,
  MockQuestion,
  MockTest,
  MockTestAttempt,
} from '../types/models';

interface ActiveExamSnapshot {
  testId: string;
  startedAtMs: number;
  endTimeMs: number;
  currentIdx: number;
  answers: Record<string, number>;
  marked: Record<string, boolean>;
}

function formatTimer(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MockTestsPage() {
  const {
    user,
    subjects,
    quizzes,
    mockTests,
    mockQuestions,
    mockAttempts,
    addMockTest,
    updateMockTest,
    deleteMockTest,
    addMockQuestion,
    addMockQuestionsBatch,
    updateMockQuestion,
    deleteMockQuestion,
    recordMockAttempt,
    addToast,
  } = useStudyPilot();

  const storageKey = user ? `sp_active_mock_${user.uid}` : '';

  // Navigation mode within Mock Tests Center
  const [viewMode, setViewMode] = useState<'dashboard' | 'manage' | 'exam' | 'result'>('dashboard');
  const [selectedTestId, setSelectedTestId] = useState<string>('');
  const [activeAttempt, setActiveAttempt] = useState<MockTestAttempt | null>(null);

  // Create / Edit Test modal
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<MockTest | null>(null);
  const [tTitle, setTTitle] = useState('');
  const [tSubjectId, setTSubjectId] = useState('');
  const [tDuration, setTDuration] = useState(60);
  const [tQuestionCount, setTQuestionCount] = useState(20);
  const [tMarksCorrect, setTMarksCorrect] = useState(1);
  const [tNegativeMarks, setTNegativeMarks] = useState(0.25);
  const [tInstructions, setTInstructions] = useState('');

  // Question Manager modal
  const [qModalOpen, setQModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<MockQuestion | null>(null);
  const [qTopic, setQTopic] = useState('');
  const [qDifficulty, setQDifficulty] = useState<DifficultyLevel>('moderate');
  const [qTagsInput, setQTagsInput] = useState('');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptions, setQOptions] = useState<string[]>(['', '', '', '']);
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qExplanation, setQExplanation] = useState('');

  // Import from Question Bank modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedBankIds, setSelectedBankIds] = useState<Record<string, boolean>>({});

  // Delete confirmations
  const [deleteTestTarget, setDeleteTestTarget] = useState<MockTest | null>(null);
  const [deleteQTarget, setDeleteQTarget] = useState<MockQuestion | null>(null);

  // Active Exam runtime state
  const [examTest, setExamTest] = useState<MockTest | null>(null);
  const [examQuestions, setExamQuestions] = useState<MockQuestion[]>([]);
  const [examAnswers, setExamAnswers] = useState<Record<string, number>>({});
  const [examMarked, setExamMarked] = useState<Record<string, boolean>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [examStartedAtMs, setExamStartedAtMs] = useState(0);
  const [examEndTimeMs, setExamEndTimeMs] = useState(0);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [resumableSnapshot, setResumableSnapshot] = useState<ActiveExamSnapshot | null>(null);
  const submittingRef = useRef(false);

  // Result filter
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect' | 'correct' | 'unattempted'>('all');

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const questionsByTest = useMemo(() => {
    const map = new Map<string, MockQuestion[]>();
    for (const q of mockQuestions) {
      const list = map.get(q.testId) || [];
      list.push(q);
      map.set(q.testId, list);
    }
    for (const [, list] of map) {
      list.sort((a, b) => a.orderIndex - b.orderIndex);
    }
    return map;
  }, [mockQuestions]);

  const managedTest = useMemo(
    () => mockTests.find((t) => t.id === selectedTestId) || null,
    [mockTests, selectedTestId]
  );

  const managedQuestions = useMemo(
    () => (selectedTestId ? questionsByTest.get(selectedTestId) || [] : []),
    [questionsByTest, selectedTestId]
  );

  // Detect saved active exam snapshot after refresh
  useEffect(() => {
    if (!storageKey) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        setResumableSnapshot(null);
        return;
      }
      const parsed = JSON.parse(raw) as ActiveExamSnapshot;
      if (parsed && parsed.testId && parsed.endTimeMs > Date.now()) {
        setResumableSnapshot(parsed);
      } else {
        localStorage.removeItem(storageKey);
        setResumableSnapshot(null);
      }
    } catch {
      setResumableSnapshot(null);
    }
  }, [storageKey]);

  // Persist active exam snapshot on state changes
  useEffect(() => {
    if (viewMode !== 'exam' || !examTest || !storageKey) return;
    const snap: ActiveExamSnapshot = {
      testId: examTest.id,
      startedAtMs: examStartedAtMs,
      endTimeMs: examEndTimeMs,
      currentIdx,
      answers: examAnswers,
      marked: examMarked,
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(snap));
    } catch {
      // Ignore storage quota issues
    }
  }, [viewMode, examTest, examStartedAtMs, examEndTimeMs, currentIdx, examAnswers, examMarked, storageKey]);

  const submitExam = useCallback(
    async (isAutoTimeout = false) => {
      if (submittingRef.current || !examTest || examQuestions.length === 0) return;
      submittingRef.current = true;

      try {
        let correctCount = 0;
        let incorrectCount = 0;
        let unattemptedCount = 0;
        const answerEntries: MockAnswerEntry[] = [];

        for (const q of examQuestions) {
          const selected = examAnswers[q.id];
          const isMarked = Boolean(examMarked[q.id]);
          if (selected === undefined) {
            unattemptedCount += 1;
            answerEntries.push({
              questionId: q.id,
              topicName: q.topicName,
              selectedIndex: null,
              correctIndex: q.correctIndex,
              isCorrect: false,
              markedForReview: isMarked,
            });
          } else if (selected === q.correctIndex) {
            correctCount += 1;
            answerEntries.push({
              questionId: q.id,
              topicName: q.topicName,
              selectedIndex: selected,
              correctIndex: q.correctIndex,
              isCorrect: true,
              markedForReview: isMarked,
            });
          } else {
            incorrectCount += 1;
            answerEntries.push({
              questionId: q.id,
              topicName: q.topicName,
              selectedIndex: selected,
              correctIndex: q.correctIndex,
              isCorrect: false,
              markedForReview: isMarked,
            });
          }
        }

        const attemptedCount = correctCount + incorrectCount;
        const effectiveTotalMarks = Number(
          (examQuestions.length * examTest.marksPerCorrect).toFixed(2)
        );
        const rawScore =
          correctCount * examTest.marksPerCorrect - incorrectCount * examTest.negativeMarks;
        const percentage =
          effectiveTotalMarks > 0 ? (rawScore / effectiveTotalMarks) * 100 : 0;
        const accuracy = attemptedCount > 0 ? (correctCount / attemptedCount) * 100 : 0;
        const durationSeconds = Math.max(
          1,
          Math.min(
            examTest.durationMinutes * 60,
            Math.round((Date.now() - examStartedAtMs) / 1000)
          )
        );

        const saved = await recordMockAttempt({
          testId: examTest.id,
          testTitle: examTest.title,
          subjectId: examTest.subjectId || '',
          subjectName: examTest.subjectName || '',
          totalQuestions: examQuestions.length,
          attemptedCount,
          correctCount,
          incorrectCount,
          unattemptedCount,
          score: rawScore,
          totalMarks: effectiveTotalMarks,
          percentage,
          accuracy,
          durationSeconds,
          answers: answerEntries,
        });

        if (storageKey) localStorage.removeItem(storageKey);
        setResumableSnapshot(null);
        setSubmitConfirmOpen(false);
        setActiveAttempt(saved);
        setSelectedTestId(examTest.id);
        setReviewFilter('all');
        setViewMode('result');

        addToast({
          type: 'success',
          title: isAutoTimeout ? 'Time expired — test auto-submitted' : 'Mock test submitted',
          description: `Score: ${saved.score}/${saved.totalMarks} (${saved.percentage}%)`,
        });
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Failed to record mock test attempt',
          description: err instanceof Error ? err.message : undefined,
        });
      } finally {
        submittingRef.current = false;
      }
    },
    [
      examTest,
      examQuestions,
      examAnswers,
      examMarked,
      examStartedAtMs,
      recordMockAttempt,
      storageKey,
      addToast,
    ]
  );

  // Live countdown timer while in exam mode
  useEffect(() => {
    if (viewMode !== 'exam' || !examEndTimeMs) return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((examEndTimeMs - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0) {
        void submitExam(true);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [viewMode, examEndTimeMs, submitExam]);

  // Dashboard Metrics
  const stats = useMemo(() => {
    if (mockAttempts.length === 0) {
      return { bestPct: 0, avgPct: 0, subjectBreakdown: [] as Array<{ subject: string; attempts: number; avgPct: number }> };
    }
    const bestPct = Math.max(...mockAttempts.map((a) => a.percentage));
    const avgPct = Number(
      (mockAttempts.reduce((acc, a) => acc + a.percentage, 0) / mockAttempts.length).toFixed(1)
    );

    const bySubject = new Map<string, { sum: number; count: number }>();
    for (const att of mockAttempts) {
      const label = att.subjectName || 'General';
      const cur = bySubject.get(label) || { sum: 0, count: 0 };
      cur.sum += att.percentage;
      cur.count += 1;
      bySubject.set(label, cur);
    }
    const subjectBreakdown = Array.from(bySubject.entries()).map(([subject, val]) => ({
      subject,
      attempts: val.count,
      avgPct: Number((val.sum / val.count).toFixed(1)),
    }));
    return { bestPct, avgPct, subjectBreakdown };
  }, [mockAttempts]);

  const sortedAttempts = useMemo(() => [...mockAttempts].reverse(), [mockAttempts]);

  // Test Form Handlers
  const openCreateTest = () => {
    setEditingTest(null);
    setTTitle('');
    setTSubjectId(subjects[0]?.id || '');
    setTDuration(45);
    setTQuestionCount(15);
    setTMarksCorrect(1);
    setTNegativeMarks(0.25);
    setTInstructions('Read each question carefully. Negative marking applies to incorrect responses.');
    setTestModalOpen(true);
  };

  const openEditTest = (test: MockTest) => {
    setEditingTest(test);
    setTTitle(test.title);
    setTSubjectId(test.subjectId || '');
    setTDuration(test.durationMinutes);
    setTQuestionCount(test.totalQuestions);
    setTMarksCorrect(test.marksPerCorrect);
    setTNegativeMarks(test.negativeMarks);
    setTInstructions(test.instructions || '');
    setTestModalOpen(true);
  };

  const handleSaveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim()) return;
    const subjName = tSubjectId ? subjectMap.get(tSubjectId)?.name || '' : '';
    const totalMarks = Number((Math.max(1, tQuestionCount) * Math.max(0.25, tMarksCorrect)).toFixed(2));

    if (editingTest) {
      await updateMockTest({
        ...editingTest,
        title: tTitle,
        subjectId: tSubjectId,
        subjectName: subjName,
        durationMinutes: tDuration,
        totalQuestions: tQuestionCount,
        marksPerCorrect: tMarksCorrect,
        negativeMarks: tNegativeMarks,
        totalMarks,
        instructions: tInstructions,
      });
      addToast({ type: 'success', title: 'Mock test updated' });
    } else {
      const created = await addMockTest({
        title: tTitle,
        subjectId: tSubjectId,
        subjectName: subjName,
        durationMinutes: tDuration,
        totalQuestions: tQuestionCount,
        marksPerCorrect: tMarksCorrect,
        negativeMarks: tNegativeMarks,
        totalMarks,
        instructions: tInstructions,
      });
      addToast({ type: 'success', title: 'Mock test created — add questions below' });
      setSelectedTestId(created.id);
      setViewMode('manage');
    }
    setTestModalOpen(false);
  };

  // Question Form Handlers
  const openAddQuestion = () => {
    setEditingQuestion(null);
    setQTopic('');
    setQDifficulty('moderate');
    setQTagsInput('');
    setQPrompt('');
    setQOptions(['', '', '', '']);
    setQCorrectIdx(0);
    setQExplanation('');
    setQModalOpen(true);
  };

  const openEditQuestion = (q: MockQuestion) => {
    setEditingQuestion(q);
    setQTopic(q.topicName);
    setQDifficulty(q.difficulty);
    setQTagsInput((q.tags || []).join(', '));
    setQPrompt(q.question);
    setQOptions([...q.options]);
    setQCorrectIdx(q.correctIndex);
    setQExplanation(q.explanation || '');
    setQModalOpen(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managedTest) return;
    const cleanOptions = qOptions.map((o) => o.trim()).filter(Boolean);
    if (!qPrompt.trim() || !qTopic.trim() || cleanOptions.length < 2) {
      addToast({
        type: 'error',
        title: 'Provide a topic, question prompt, and at least 2 answer options.',
      });
      return;
    }

    const tags = qTagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (editingQuestion) {
      await updateMockQuestion({
        ...editingQuestion,
        topicName: qTopic,
        difficulty: qDifficulty,
        tags,
        question: qPrompt,
        options: cleanOptions,
        correctIndex: Math.min(cleanOptions.length - 1, qCorrectIdx),
        explanation: qExplanation,
      });
      addToast({ type: 'success', title: 'Question updated' });
    } else {
      await addMockQuestion({
        testId: managedTest.id,
        subjectId: managedTest.subjectId || '',
        topicName: qTopic,
        difficulty: qDifficulty,
        tags,
        question: qPrompt,
        options: cleanOptions,
        correctIndex: Math.min(cleanOptions.length - 1, qCorrectIdx),
        explanation: qExplanation,
        orderIndex: managedQuestions.length,
      });
      addToast({ type: 'success', title: 'Question added to mock test' });
    }
    setQModalOpen(false);
  };

  const handleImportFromBank = async () => {
    if (!managedTest) return;
    const picked = quizzes.filter((q) => selectedBankIds[q.id]);
    if (picked.length === 0) return;

    const startIdx = managedQuestions.length;
    await addMockQuestionsBatch(
      picked.map((item, idx) => ({
        testId: managedTest.id,
        subjectId: managedTest.subjectId || item.subjectId || '',
        topicName: item.topicName,
        difficulty: item.difficulty || 'moderate',
        tags: item.tags || [],
        question: item.question,
        options: item.options,
        correctIndex: item.correctIndex,
        explanation: item.explanation || '',
        orderIndex: startIdx + idx,
      }))
    );
    addToast({ type: 'success', title: `Imported ${picked.length} questions into test` });
    setSelectedBankIds({});
    setImportModalOpen(false);
  };

  const startMockExam = (test: MockTest, snapshot?: ActiveExamSnapshot) => {
    const qs = questionsByTest.get(test.id) || [];
    if (qs.length === 0) {
      addToast({
        type: 'info',
        title: 'Add questions before starting',
        description: 'Open Questions to create or import MCQs into this mock test.',
      });
      setSelectedTestId(test.id);
      setViewMode('manage');
      return;
    }

    submittingRef.current = false;
    const now = Date.now();
    setExamTest(test);
    setExamQuestions(qs);
    if (snapshot && snapshot.testId === test.id) {
      setExamAnswers(snapshot.answers || {});
      setExamMarked(snapshot.marked || {});
      setCurrentIdx(Math.min(qs.length - 1, Math.max(0, snapshot.currentIdx || 0)));
      setExamStartedAtMs(snapshot.startedAtMs);
      setExamEndTimeMs(snapshot.endTimeMs);
      setSecondsLeft(Math.max(1, Math.ceil((snapshot.endTimeMs - now) / 1000)));
    } else {
      setExamAnswers({});
      setExamMarked({});
      setCurrentIdx(0);
      setExamStartedAtMs(now);
      const endMs = now + test.durationMinutes * 60 * 1000;
      setExamEndTimeMs(endMs);
      setSecondsLeft(test.durationMinutes * 60);
    }
    setViewMode('exam');
  };

  // Exam stats summary
  const examCounts = useMemo(() => {
    const answered = examQuestions.filter((q) => examAnswers[q.id] !== undefined).length;
    const marked = examQuestions.filter((q) => examMarked[q.id]).length;
    const unanswered = examQuestions.length - answered;
    return { answered, marked, unanswered };
  }, [examQuestions, examAnswers, examMarked]);

  const currentExamQuestion = examQuestions[currentIdx];

  // Filtered Result entries
  const filteredReviewAnswers = useMemo(() => {
    if (!activeAttempt) return [];
    const testQs = new Map((questionsByTest.get(activeAttempt.testId) || []).map((q) => [q.id, q]));
    return activeAttempt.answers
      .map((entry, idx) => ({
        entry,
        index: idx,
        question: testQs.get(entry.questionId),
      }))
      .filter(({ entry }) => {
        if (reviewFilter === 'correct') return entry.isCorrect;
        if (reviewFilter === 'incorrect') return entry.selectedIndex !== null && !entry.isCorrect;
        if (reviewFilter === 'unattempted') return entry.selectedIndex === null;
        return true;
      });
  }, [activeAttempt, questionsByTest, reviewFilter]);

  return (
    <AppShell
      title={
        viewMode === 'exam' && examTest
          ? examTest.title
          : viewMode === 'manage' && managedTest
            ? `Questions · ${managedTest.title}`
            : viewMode === 'result' && activeAttempt
              ? `Results · ${activeAttempt.testTitle}`
              : 'Mock Test Center'
      }
      subtitle={
        viewMode === 'exam'
          ? 'Live timed examination mode. Your answers and timer are preserved automatically.'
          : viewMode === 'manage'
            ? 'Add, edit, or import multiple-choice questions with topic tags, difficulty, and explanations.'
            : viewMode === 'result'
              ? 'Detailed score breakdown with negative marking and question-by-question review.'
              : 'Create full-length timed mock exams with negative marking, question palettes, and performance analytics.'
      }
      actions={
        viewMode === 'dashboard' ? (
          <Button onClick={openCreateTest}>
            <Plus className="h-4 w-4" />
            Create Mock Test
          </Button>
        ) : viewMode === 'manage' ? (
          <>
            <Button variant="secondary" onClick={() => setViewMode('dashboard')}>
              <ArrowLeft className="h-4 w-4" />
              All Mock Tests
            </Button>
            <Button variant="secondary" onClick={() => setImportModalOpen(true)}>
              <Import className="h-4 w-4" />
              Import from Question Bank
            </Button>
            <Button onClick={openAddQuestion}>
              <Plus className="h-4 w-4" />
              Add Question
            </Button>
          </>
        ) : viewMode === 'result' ? (
          <Button variant="secondary" onClick={() => setViewMode('dashboard')}>
            <ArrowLeft className="h-4 w-4" />
            Back to Mock Tests
          </Button>
        ) : undefined
      }
    >
      {/* Resume Interrupted Test Banner */}
      {viewMode === 'dashboard' && resumableSnapshot && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-blue-700" />
            <div>
              <p className="text-sm font-semibold text-neutral-950">
                Unfinished mock test session detected
              </p>
              <p className="text-xs text-neutral-600">
                Resume where you left off with saved responses and remaining time (
                {formatTimer(Math.ceil((resumableSnapshot.endTimeMs - Date.now()) / 1000))}).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (storageKey) localStorage.removeItem(storageKey);
                setResumableSnapshot(null);
              }}
            >
              Discard
            </Button>
            <Button
              size="sm"
              onClick={() => {
                const target = mockTests.find((t) => t.id === resumableSnapshot.testId);
                if (target) startMockExam(target, resumableSnapshot);
              }}
            >
              Resume Exam
            </Button>
          </div>
        </div>
      )}

      {/* DASHBOARD VIEW */}
      {viewMode === 'dashboard' && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <p className="text-xs font-medium text-neutral-500">Created Mock Tests</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-neutral-950">
                {mockTests.length}
              </p>
              <p className="mt-1 text-xs text-neutral-500 tabular-nums">
                {mockQuestions.length} total questions
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <p className="text-xs font-medium text-neutral-500">Completed Attempts</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-neutral-950">
                {mockAttempts.length}
              </p>
              <p className="mt-1 text-xs text-neutral-500">Recorded in cloud history</p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <p className="text-xs font-medium text-neutral-500">Best Score</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-emerald-700">
                {stats.bestPct}%
              </p>
              <p className="mt-1 text-xs text-neutral-500">Peak mock test score</p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <p className="text-xs font-medium text-neutral-500">Average Score</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-blue-700">
                {stats.avgPct}%
              </p>
              <p className="mt-1 text-xs text-neutral-500">Across completed exams</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Available Tests */}
            <section className="space-y-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-neutral-950">
                  Your Mock Tests
                </h2>
              </div>

              {mockTests.length === 0 ? (
                <EmptyState
                  icon={<ClipboardCheck className="h-5 w-5" />}
                  title="No mock tests created yet"
                  description="Create your first timed mock test with custom marks, negative marking, and topic-wise questions."
                  action={
                    <Button onClick={openCreateTest}>
                      <Plus className="h-4 w-4" />
                      Create First Mock Test
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {mockTests.map((test) => {
                    const qs = questionsByTest.get(test.id) || [];
                    const effectiveMarks = Number(
                      ((qs.length || test.totalQuestions) * test.marksPerCorrect).toFixed(2)
                    );
                    return (
                      <div
                        key={test.id}
                        className="rounded-xl border border-neutral-200 bg-white p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="font-display text-base font-bold text-neutral-950">
                              {test.title}
                            </h3>
                            <p className="mt-1 text-xs text-neutral-500 tabular-nums">
                              {test.subjectName || 'General'} · {test.durationMinutes} min ·{' '}
                              {qs.length}/{test.totalQuestions} questions ready · {effectiveMarks}{' '}
                              marks (+{test.marksPerCorrect} / -{test.negativeMarks})
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              onClick={() => startMockExam(test)}
                              disabled={qs.length === 0}
                            >
                              <Play className="h-3.5 w-3.5" />
                              Start Test
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setSelectedTestId(test.id);
                                setViewMode('manage');
                              }}
                            >
                              Questions ({qs.length})
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEditTest(test)}
                              aria-label="Edit mock test"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeleteTestTarget(test)}
                              className="text-rose-600 hover:bg-rose-50"
                              aria-label="Delete mock test"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recent Attempts & Subject Performance */}
            <aside className="space-y-6 lg:col-span-5">
              <div className="rounded-xl border border-neutral-200 bg-white p-5">
                <h2 className="font-display text-base font-semibold text-neutral-950">
                  Recent Mock Attempts
                </h2>
                {sortedAttempts.length === 0 ? (
                  <p className="mt-4 text-xs text-neutral-500">
                    Complete a mock test to view your scorecards and question-by-question review.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-neutral-100">
                    {sortedAttempts.slice(0, 8).map((att) => (
                      <div key={att.id} className="flex items-center justify-between gap-2 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-neutral-950">
                            {att.testTitle}
                          </p>
                          <p className="text-xs text-neutral-500 tabular-nums">
                            Score {att.score}/{att.totalMarks} ({att.percentage}%) · Accuracy{' '}
                            {att.accuracy}% · {formatTimer(att.durationSeconds)}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setActiveAttempt(att);
                            setReviewFilter('all');
                            setViewMode('result');
                          }}
                        >
                          Review
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {stats.subjectBreakdown.length > 0 && (
                <div className="rounded-xl border border-neutral-200 bg-white p-5">
                  <h2 className="font-display text-base font-semibold text-neutral-950">
                    Subject-Wise Performance
                  </h2>
                  <div className="mt-3 space-y-3">
                    {stats.subjectBreakdown.map((item) => (
                      <div key={item.subject}>
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-neutral-900">
                            {item.subject} ({item.attempts})
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-blue-700">
                            {item.avgPct}%
                          </span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${Math.max(0, Math.min(100, item.avgPct))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </div>
        </>
      )}

      {/* QUESTION MANAGER VIEW */}
      {viewMode === 'manage' && managedTest && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-5">
            <div>
              <p className="text-xs font-medium text-neutral-500">
                {managedTest.subjectName || 'General'} · {managedTest.durationMinutes} min · +
                {managedTest.marksPerCorrect} / -{managedTest.negativeMarks} marking
              </p>
              <p className="mt-1 text-sm font-semibold text-neutral-950 tabular-nums">
                {managedQuestions.length} of {managedTest.totalQuestions} planned questions added
              </p>
            </div>
            <Button
              onClick={() => startMockExam(managedTest)}
              disabled={managedQuestions.length === 0}
            >
              <Play className="h-4 w-4" />
              Launch Mock Test
            </Button>
          </div>

          {managedQuestions.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="h-5 w-5" />}
              title="No questions in this mock test yet"
              description="Add custom MCQs or import questions directly from your Quizzes Question Bank."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="secondary" onClick={() => setImportModalOpen(true)}>
                    <Import className="h-4 w-4" />
                    Import from Question Bank
                  </Button>
                  <Button onClick={openAddQuestion}>
                    <Plus className="h-4 w-4" />
                    Add Question
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
              {managedQuestions.map((q, idx) => (
                <div key={q.id} className="flex items-start justify-between gap-4 p-5">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-neutral-500">
                      Q{idx + 1} · {q.topicName} ·{' '}
                      <span className="capitalize">{q.difficulty}</span>
                    </p>
                    <p className="mt-1 text-sm font-semibold text-neutral-950">{q.question}</p>
                    <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => (
                        <div
                          key={optIdx}
                          className={`rounded-lg border px-3 py-1.5 text-xs ${
                            optIdx === q.correctIndex
                              ? 'border-emerald-300 bg-emerald-50 font-medium text-emerald-900'
                              : 'border-neutral-200 bg-neutral-50 text-neutral-700'
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}. {opt}
                        </div>
                      ))}
                    </div>
                    {q.explanation && (
                      <p className="mt-2 text-xs text-neutral-600">
                        <strong>Explanation:</strong> {q.explanation}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEditQuestion(q)}
                      aria-label="Edit question"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleteQTarget(q)}
                      className="text-rose-600 hover:bg-rose-50"
                      aria-label="Delete question"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* EXAM INTERFACE VIEW */}
      {viewMode === 'exam' && examTest && currentExamQuestion && (
        <div className="space-y-6">
          {/* Exam Top Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium tabular-nums">
              <span className="text-emerald-700">Answered: {examCounts.answered}</span>
              <span className="text-neutral-600">Unanswered: {examCounts.unanswered}</span>
              <span className="text-amber-700">Marked: {examCounts.marked}</span>
            </div>

            <div className="flex items-center gap-3">
              <div
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-sm font-bold tabular-nums ${
                  secondsLeft <= 120
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-neutral-200 bg-neutral-50 text-neutral-950'
                }`}
              >
                <Clock className="h-4 w-4" />
                {formatTimer(secondsLeft)}
              </div>
              <Button onClick={() => setSubmitConfirmOpen(true)}>Submit Test</Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Active Question Panel */}
            <div className="rounded-xl border border-neutral-200 bg-white p-6 lg:col-span-8">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                  Question {currentIdx + 1} of {examQuestions.length}
                </span>
                <span className="text-xs text-neutral-500">
                  {currentExamQuestion.topicName} ·{' '}
                  <span className="capitalize">{currentExamQuestion.difficulty}</span>
                </span>
              </div>

              <p className="mt-4 text-base font-semibold leading-relaxed text-neutral-950">
                {currentExamQuestion.question}
              </p>

              <div className="mt-5 space-y-2.5">
                {currentExamQuestion.options.map((opt, optIdx) => {
                  const selected = examAnswers[currentExamQuestion.id] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() =>
                        setExamAnswers((prev) => ({
                          ...prev,
                          [currentExamQuestion.id]: optIdx,
                        }))
                      }
                      className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'border-blue-600 bg-blue-50/70 font-medium text-blue-950'
                          : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                          selected
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-neutral-300 text-neutral-600'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4">
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant={examMarked[currentExamQuestion.id] ? 'primary' : 'secondary'}
                    onClick={() =>
                      setExamMarked((prev) => ({
                        ...prev,
                        [currentExamQuestion.id]: !prev[currentExamQuestion.id],
                      }))
                    }
                  >
                    <Flag className="h-3.5 w-3.5" />
                    {examMarked[currentExamQuestion.id] ? 'Marked for Review' : 'Mark for Review'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={examAnswers[currentExamQuestion.id] === undefined}
                    onClick={() =>
                      setExamAnswers((prev) => {
                        const copy = { ...prev };
                        delete copy[currentExamQuestion.id];
                        return copy;
                      })
                    }
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    Clear
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    disabled={currentIdx >= examQuestions.length - 1}
                    onClick={() =>
                      setCurrentIdx((i) => Math.min(examQuestions.length - 1, i + 1))
                    }
                  >
                    Next Question
                  </Button>
                </div>
              </div>
            </div>

            {/* Question Navigation Palette */}
            <aside className="rounded-xl border border-neutral-200 bg-white p-5 lg:col-span-4">
              <h3 className="font-display text-sm font-semibold text-neutral-950">
                Question Palette
              </h3>
              <div className="mt-3 grid grid-cols-5 gap-2">
                {examQuestions.map((q, idx) => {
                  const answered = examAnswers[q.id] !== undefined;
                  const marked = Boolean(examMarked[q.id]);
                  const active = idx === currentIdx;

                  let cls = 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50';
                  if (answered && marked) {
                    cls = 'border-indigo-600 bg-indigo-600 text-white';
                  } else if (answered) {
                    cls = 'border-emerald-600 bg-emerald-600 text-white';
                  } else if (marked) {
                    cls = 'border-amber-400 bg-amber-100 text-amber-900';
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`h-9 rounded-lg border font-mono text-xs font-semibold tabular-nums cursor-pointer ${cls} ${
                        active ? 'ring-2 ring-blue-600 ring-offset-1' : ''
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 space-y-1.5 border-t border-neutral-100 pt-4 text-xs text-neutral-600">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-emerald-600" />
                  <span>Answered</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded border border-amber-400 bg-amber-100" />
                  <span>Marked for Review</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-indigo-600" />
                  <span>Answered &amp; Marked</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded border border-neutral-300 bg-white" />
                  <span>Unattempted</span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* RESULT & REVIEW VIEW */}
      {viewMode === 'result' && activeAttempt && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs text-neutral-500">Total Score</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-blue-700">
                {activeAttempt.score}/{activeAttempt.totalMarks}
              </p>
              <p className="text-xs text-neutral-500 tabular-nums">{activeAttempt.percentage}%</p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs text-neutral-500">Accuracy</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-950">
                {activeAttempt.accuracy}%
              </p>
              <p className="text-xs text-neutral-500 tabular-nums">
                {activeAttempt.attemptedCount} attempted
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs text-neutral-500">Correct</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-700">
                {activeAttempt.correctCount}
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs text-neutral-500">Incorrect</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-rose-700">
                {activeAttempt.incorrectCount}
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs text-neutral-500">Unattempted</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-700">
                {activeAttempt.unattemptedCount}
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs text-neutral-500">Time Spent</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-950">
                {formatTimer(activeAttempt.durationSeconds)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Question-by-Question Review
            </h2>
            <div className="inline-flex rounded-lg border border-neutral-200 bg-white p-1 text-xs">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'incorrect', label: 'Incorrect' },
                  { id: 'correct', label: 'Correct' },
                  { id: 'unattempted', label: 'Unattempted' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setReviewFilter(f.id)}
                  className={`rounded px-3 py-1 font-medium cursor-pointer ${
                    reviewFilter === f.id ? 'bg-blue-600 text-white' : 'text-neutral-600'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {filteredReviewAnswers.map(({ entry, index, question }) => (
              <div
                key={`${entry.questionId}-${index}`}
                className="rounded-xl border border-neutral-200 bg-white p-5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-neutral-500">
                    Q{index + 1} · {entry.topicName}
                  </span>
                  {entry.selectedIndex === null ? (
                    <span className="font-medium text-neutral-500">Unattempted</span>
                  ) : entry.isCorrect ? (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Correct
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                      <XCircle className="h-3.5 w-3.5" />
                      Incorrect
                    </span>
                  )}
                </div>

                <p className="mt-2 text-sm font-semibold text-neutral-950">
                  {question ? question.question : `Question ${index + 1}`}
                </p>

                {question && (
                  <div className="mt-3 space-y-1.5">
                    {question.options.map((opt, optIdx) => {
                      const isCorrect = optIdx === entry.correctIndex;
                      const isStudent = optIdx === entry.selectedIndex;
                      let cls = 'border-neutral-200 bg-white text-neutral-700';
                      if (isCorrect) cls = 'border-emerald-300 bg-emerald-50 text-emerald-950';
                      else if (isStudent) cls = 'border-rose-300 bg-rose-50 text-rose-950';

                      return (
                        <div
                          key={optIdx}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${cls}`}
                        >
                          <span>
                            {String.fromCharCode(65 + optIdx)}. {opt}
                          </span>
                          <span className="font-medium">
                            {isCorrect ? 'Correct Answer' : isStudent ? 'Your Answer' : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {question?.explanation && (
                  <p className="mt-3 rounded-lg bg-neutral-50 p-3 text-xs text-neutral-700">
                    <strong>Explanation:</strong> {question.explanation}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Mock Test Modal */}
      <Modal
        open={testModalOpen}
        onClose={() => setTestModalOpen(false)}
        title={editingTest ? 'Edit Mock Test' : 'Create Mock Test'}
      >
        <form onSubmit={handleSaveTest} className="space-y-4">
          <div>
            <label className={LABEL_CLASS}>Mock test title *</label>
            <input
              type="text"
              required
              value={tTitle}
              onChange={(e) => setTTitle(e.target.value)}
              placeholder="e.g., Operating Systems Full Midterm Mock"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Subject</label>
              <select
                value={tSubjectId}
                onChange={(e) => setTSubjectId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">General / Multi-Subject</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Duration (minutes)</label>
              <input
                type="number"
                min={1}
                max={360}
                value={tDuration}
                onChange={(e) => setTDuration(Number(e.target.value) || 30)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Planned questions</label>
              <input
                type="number"
                min={1}
                max={200}
                value={tQuestionCount}
                onChange={(e) => setTQuestionCount(Number(e.target.value) || 10)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Marks per correct answer</label>
              <input
                type="number"
                min={0.25}
                max={100}
                step={0.25}
                value={tMarksCorrect}
                onChange={(e) => setTMarksCorrect(Number(e.target.value) || 1)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Negative marks per wrong answer</label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.25}
                value={tNegativeMarks}
                onChange={(e) => setTNegativeMarks(Math.max(0, Number(e.target.value) || 0))}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Instructions</label>
            <textarea
              rows={2}
              value={tInstructions}
              onChange={(e) => setTInstructions(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setTestModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingTest ? 'Save Changes' : 'Create Mock Test'}</Button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Question Modal */}
      <Modal
        open={qModalOpen}
        onClose={() => setQModalOpen(false)}
        title={editingQuestion ? 'Edit Mock Question' : 'Add Mock Question'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveQuestion} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Topic *</label>
              <input
                type="text"
                required
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
                placeholder="e.g., Memory Management"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Difficulty</label>
              <select
                value={qDifficulty}
                onChange={(e) => setQDifficulty(e.target.value as DifficultyLevel)}
                className={INPUT_CLASS}
              >
                <option value="easy">Easy</option>
                <option value="moderate">Moderate</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Tags (comma-separated)</label>
              <input
                type="text"
                value={qTagsInput}
                onChange={(e) => setQTagsInput(e.target.value)}
                placeholder="paging, conceptual"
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

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className={LABEL_CLASS}>Options (2 to 6) *</label>
              {qOptions.length < 6 && (
                <button
                  type="button"
                  onClick={() => setQOptions((prev) => [...prev, ''])}
                  className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  + Add option
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {qOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    required={idx < 2}
                    value={opt}
                    onChange={(e) =>
                      setQOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                    className={INPUT_CLASS}
                  />
                  {qOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        setQOptions((prev) => prev.filter((_, i) => i !== idx));
                        setQCorrectIdx((c) => Math.max(0, Math.min(c, qOptions.length - 2)));
                      }}
                      className="text-xs text-neutral-400 hover:text-rose-600 cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Correct Answer</label>
            <select
              value={qCorrectIdx}
              onChange={(e) => setQCorrectIdx(Number(e.target.value))}
              className={INPUT_CLASS}
            >
              {qOptions.map((_, idx) => (
                <option key={idx} value={idx}>
                  Option {String.fromCharCode(65 + idx)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={LABEL_CLASS}>Explanation (optional)</label>
            <textarea
              rows={2}
              value={qExplanation}
              onChange={(e) => setQExplanation(e.target.value)}
              placeholder="Explain why this option is correct..."
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setQModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingQuestion ? 'Save Question' : 'Add Question'}</Button>
          </div>
        </form>
      </Modal>

      {/* Import from Question Bank Modal */}
      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import Questions from Question Bank"
        maxWidth="max-w-2xl"
      >
        {quizzes.length === 0 ? (
          <p className="py-4 text-sm text-neutral-600">
            Your Question Bank in Quizzes &amp; Practice is empty. Add questions there first, or add
            questions directly here.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="max-h-80 divide-y divide-neutral-100 overflow-y-auto rounded-lg border border-neutral-200">
              {quizzes.map((q) => (
                <label
                  key={q.id}
                  className="flex cursor-pointer items-start gap-3 p-3 hover:bg-neutral-50"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(selectedBankIds[q.id])}
                    onChange={(e) =>
                      setSelectedBankIds((prev) => ({ ...prev, [q.id]: e.target.checked }))
                    }
                    className="mt-1"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-neutral-500">{q.topicName}</p>
                    <p className="text-sm text-neutral-900">{q.question}</p>
                  </div>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setImportModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleImportFromBank}>
                Import Selected ({Object.values(selectedBankIds).filter(Boolean).length})
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Submit Confirmation Modal */}
      <Modal
        open={submitConfirmOpen}
        onClose={() => setSubmitConfirmOpen(false)}
        title="Submit Mock Test?"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <p>
                Answered: <strong>{examCounts.answered}</strong> · Unanswered:{' '}
                <strong>{examCounts.unanswered}</strong> · Marked for Review:{' '}
                <strong>{examCounts.marked}</strong>
              </p>
              <p className="mt-1">
                Once submitted, your score and question-by-question review will be saved to your
                account.
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSubmitConfirmOpen(false)}>
              Continue Test
            </Button>
            <Button onClick={() => void submitExam(false)}>Confirm &amp; Submit</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTestTarget)}
        onClose={() => setDeleteTestTarget(null)}
        title="Delete Mock Test"
        message={`Delete "${deleteTestTarget?.title}" and all of its questions?`}
        onConfirm={async () => {
          if (!deleteTestTarget) return;
          await deleteMockTest(deleteTestTarget.id);
          addToast({ type: 'info', title: 'Mock test deleted' });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteQTarget)}
        onClose={() => setDeleteQTarget(null)}
        title="Delete Question"
        message="Remove this question from the mock test?"
        onConfirm={async () => {
          if (!deleteQTarget) return;
          await deleteMockQuestion(deleteQTarget.id);
          addToast({ type: 'info', title: 'Question deleted' });
        }}
      />
    </AppShell>
  );
}
