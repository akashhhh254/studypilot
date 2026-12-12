import { useState } from 'react';
import { Download, LogOut, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Button, INPUT_CLASS, LABEL_CLASS } from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import { FIREBASE_PROJECT_ID } from '../firebase';
import type { PreferredTimeSlot } from '../types/models';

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
    flashcards,
    attendance,
    grades,
    expenses,
    studySessions,
    updateUserProfile,
    logout,
    addToast,
  } = useStudyPilot();

  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [educationLevel, setEducationLevel] = useState(profile?.educationLevel || '');
  const [courseOrClass, setCourseOrClass] = useState(profile?.courseOrClass || '');
  const [institution, setInstitution] = useState(profile?.institution || '');
  const [semesterOrYear, setSemesterOrYear] = useState(profile?.semesterOrYear || '');
  const [dailyStudyHours, setDailyStudyHours] = useState(profile?.dailyStudyHours ?? 3);
  const [preferredTimeSlot, setPreferredTimeSlot] = useState<PreferredTimeSlot>(
    profile?.preferredTimeSlot ?? 'evening'
  );
  const [studyGoals, setStudyGoals] = useState(profile?.studyGoals || '');
  const [saving, setSaving] = useState(false);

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
    addToast({ type: 'success', title: 'Backup JSON exported' });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <AppShell
      title="Workspace Settings"
      subtitle="Manage your academic profile, study defaults, account security, and data backup."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6 lg:col-span-8"
        >
          <h2 className="font-display text-base font-semibold text-neutral-950">
            Student Profile & Study Defaults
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
              <label className={LABEL_CLASS}>Daily study hours</label>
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
              {saving ? 'Saving...' : 'Save Profile Settings'}
            </Button>
          </div>
        </form>

        <div className="space-y-6 lg:col-span-4">
          <div className="rounded-xl border border-neutral-200 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Account & Sync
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
                Export JSON Backup
              </Button>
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
