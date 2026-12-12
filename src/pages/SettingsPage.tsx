import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, LogOut, Save, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Button, INPUT_CLASS, LABEL_CLASS } from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import { FIREBASE_PROJECT_ID } from '../firebase';
import type { PreferredTimeSlot } from '../types/models';

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SettingsPage() {
  const {
    user,
    profile,
    subjects,
    topics,
    tasks,
    events,
    notes,
    quizzes,
    quizAttempts,
    mockTests,
    mockQuestions,
    mockAttempts,
    flashcards,
    attendance,
    grades,
    expenses,
    studySessions,
    updateUserProfile,
    restoreBackupJson,
    logout,
    addToast,
  } = useStudyPilot();

  const navigate = useNavigate();
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [educationLevel, setEducationLevel] = useState(profile?.educationLevel || '');
  const [courseOrClass, setCourseOrClass] = useState(profile?.courseOrClass || '');
  const [institution, setInstitution] = useState(profile?.institution || '');
  const [semesterOrYear, setSemesterOrYear] = useState(profile?.semesterOrYear || '');
  const [dailyStudyHours, setDailyStudyHours] = useState(profile?.dailyStudyHours ?? 3);
  const [weeklyStudyGoalHours, setWeeklyStudyGoalHours] = useState(
    profile?.weeklyStudyGoalHours ?? 21
  );
  const [subjectTargetPercent, setSubjectTargetPercent] = useState(
    profile?.subjectTargetPercent ?? 80
  );
  const [preferredTimeSlot, setPreferredTimeSlot] = useState<PreferredTimeSlot>(
    profile?.preferredTimeSlot ?? 'evening'
  );
  const [studyGoals, setStudyGoals] = useState(profile?.studyGoals || '');
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfile({
        fullName,
        educationLevel,
        courseOrClass,
        institution,
        semesterOrYear,
        dailyStudyHours,
        weeklyStudyGoalHours,
        subjectTargetPercent,
        preferredTimeSlot,
        studyGoals,
      });
      addToast({ type: 'success', title: 'Settings saved' });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not save settings',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      subjects,
      topics,
      tasks,
      events,
      notes,
      quizzes,
      quizAttempts,
      mockTests,
      mockQuestions,
      mockAttempts,
      flashcards,
      attendance,
      grades,
      expenses,
      studySessions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studypilot-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast({ type: 'success', title: 'Full JSON backup exported' });
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Invalid StudyPilot backup file format.');
      }
      const res = await restoreBackupJson(parsed as Record<string, unknown>);
      addToast({
        type: 'success',
        title: 'Backup restored to your account',
        description: `Imported ${res.restoredCount} records safely under your profile.`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Backup restore failed',
        description: err instanceof Error ? err.message : 'Unable to parse backup JSON.',
      });
    } finally {
      setRestoring(false);
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  };

  const handleExportSyllabusCsv = () => {
    const subMap = new Map(subjects.map((s) => [s.id, s.name]));
    downloadCsv(
      `studypilot-syllabus-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Subject', 'Chapter', 'Topic', 'Status', 'Priority', 'Difficulty', 'Estimated Minutes', 'Target Date'],
      topics.map((t) => [
        subMap.get(t.subjectId) || '',
        t.chapterName,
        t.title,
        t.status,
        t.priority,
        t.difficulty,
        t.estimatedMinutes,
        t.targetDate || '',
      ])
    );
    addToast({ type: 'success', title: 'Syllabus CSV exported' });
  };

  const handleExportMockAttemptsCsv = () => {
    downloadCsv(
      `studypilot-mock-results-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Test Title', 'Subject', 'Score', 'Total Marks', 'Percentage', 'Accuracy %', 'Correct', 'Incorrect', 'Unattempted', 'Duration (s)'],
      mockAttempts.map((a) => [
        a.testTitle,
        a.subjectName || 'General',
        a.score,
        a.totalMarks,
        a.percentage,
        a.accuracy,
        a.correctCount,
        a.incorrectCount,
        a.unattemptedCount,
        a.durationSeconds,
      ])
    );
    addToast({ type: 'success', title: 'Mock test results CSV exported' });
  };

  const handleExportGradesCsv = () => {
    downloadCsv(
      `studypilot-grades-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Subject', 'Exam Title', 'Date', 'Marks Obtained', 'Max Marks', 'Grade'],
      grades.map((g) => [g.subjectName, g.examTitle, g.examDate, g.marksObtained, g.maxMarks, g.gradeLabel || ''])
    );
    addToast({ type: 'success', title: 'Grades CSV exported' });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <AppShell
      title="Workspace Settings"
      subtitle="Manage your academic profile, study targets, JSON backup/restore, and CSV exports."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6 lg:col-span-8"
        >
          <h2 className="font-display text-base font-semibold text-neutral-950">
            Student Profile &amp; Study Goals
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Full name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Education level</label>
              <input
                type="text"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                placeholder="Undergraduate / High School"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Course / Class</label>
              <input
                type="text"
                value={courseOrClass}
                onChange={(e) => setCourseOrClass(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>School / College</label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Semester / Academic year</label>
              <input
                type="text"
                value={semesterOrYear}
                onChange={(e) => setSemesterOrYear(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Daily study goal (hours)</label>
              <input
                type="number"
                min={0.5}
                max={16}
                step={0.5}
                value={dailyStudyHours}
                onChange={(e) => setDailyStudyHours(Number(e.target.value) || 3)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Weekly study goal (hours)</label>
              <input
                type="number"
                min={1}
                max={112}
                value={weeklyStudyGoalHours}
                onChange={(e) => setWeeklyStudyGoalHours(Number(e.target.value) || 21)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Syllabus completion target (%)</label>
              <input
                type="number"
                min={10}
                max={100}
                value={subjectTargetPercent}
                onChange={(e) => setSubjectTargetPercent(Number(e.target.value) || 80)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Preferred study slot</label>
              <select
                value={preferredTimeSlot}
                onChange={(e) => setPreferredTimeSlot(e.target.value as PreferredTimeSlot)}
                className={INPUT_CLASS}
              >
                <option value="morning">Morning (08:00)</option>
                <option value="afternoon">Afternoon (13:30)</option>
                <option value="evening">Evening (18:00)</option>
                <option value="flexible">Flexible (10:00)</option>
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Academic goals</label>
            <textarea
              rows={3}
              value={studyGoals}
              onChange={(e) => setStudyGoals(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2">
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Profile & Goals'}
            </Button>
          </div>
        </form>

        <div className="space-y-6 lg:col-span-4">
          <div className="rounded-xl border border-neutral-200 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Account, Backup &amp; Export
            </h2>
            <dl className="mt-4 space-y-2 text-xs">
              <div>
                <dt className="text-neutral-500">Signed in email</dt>
                <dd className="font-medium text-neutral-950">{user?.email || profile?.email}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">Cloud project</dt>
                <dd className="font-mono text-neutral-700">{FIREBASE_PROJECT_ID}</dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-col gap-2.5">
              <Button variant="secondary" onClick={handleExportJson}>
                <Download className="h-4 w-4" />
                Export Full JSON Backup
              </Button>

              <input
                ref={restoreInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreJson}
                className="hidden"
              />
              <Button
                variant="secondary"
                disabled={restoring}
                onClick={() => restoreInputRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
                {restoring ? 'Restoring Backup...' : 'Restore from JSON Backup'}
              </Button>

              <div className="my-1 border-t border-neutral-100" />

              <Button variant="secondary" size="sm" onClick={handleExportSyllabusCsv}>
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Syllabus CSV
              </Button>
              <Button variant="secondary" size="sm" onClick={handleExportMockAttemptsCsv}>
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Mock Test Results CSV
              </Button>
              <Button variant="secondary" size="sm" onClick={handleExportGradesCsv}>
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Grades CSV
              </Button>

              <div className="my-1 border-t border-neutral-100" />

              <Button variant="danger" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Log Out
              </Button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
