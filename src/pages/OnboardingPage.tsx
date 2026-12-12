import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { GraduationCap, Plus, Trash2, ArrowRight, Check } from 'lucide-react';
import { useStudyPilot } from '../context/StudyPilotContext';
import type { PreferredTimeSlot } from '../types/models';
import { Button, INPUT_CLASS, LABEL_CLASS } from '../components/ui/Primitives';

interface DraftSubject {
  name: string;
  code: string;
  examDate: string;
}

const EDUCATION_LEVELS = [
  'High School / Secondary',
  'Undergraduate / College',
  'Engineering / B.Tech / B.E.',
  'Postgraduate / Masters',
  'Competitive Exam Preparation',
];

export function OnboardingPage() {
  const { user, profile, authReady, profileReady, completeOnboarding, addToast } = useStudyPilot();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState(profile?.fullName || user?.displayName || '');
  const [educationLevel, setEducationLevel] = useState('Undergraduate / College');
  const [courseOrClass, setCourseOrClass] = useState('');
  const [institution, setInstitution] = useState('');
  const [semesterOrYear, setSemesterOrYear] = useState('');
  const [dailyStudyHours, setDailyStudyHours] = useState(3);
  const [preferredTimeSlot, setPreferredTimeSlot] = useState<PreferredTimeSlot>('evening');
  const [studyGoals, setStudyGoals] = useState('');
  const [subjects, setSubjects] = useState<DraftSubject[]>([
    { name: '', code: '', examDate: '' },
  ]);
  const [saving, setSaving] = useState(false);

  if (authReady && !user) {
    return <Navigate to="/login" replace />;
  }

  if (authReady && profileReady && profile?.onboardingCompleted) {
    return <Navigate to="/dashboard" replace />;
  }

  const updateSubjectRow = (idx: number, patch: Partial<DraftSubject>) => {
    setSubjects((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const addSubjectRow = () => {
    if (subjects.length >= 8) return;
    setSubjects((prev) => [...prev, { name: '', code: '', examDate: '' }]);
  };

  const removeSubjectRow = (idx: number) => {
    setSubjects((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleFinish = async (skipOptional = false) => {
    setSaving(true);
    try {
      const validSubjects = skipOptional
        ? []
        : subjects.filter((s) => s.name.trim().length > 0);
      await completeOnboarding({
        fullName: fullName.trim() || user?.displayName || 'Student',
        educationLevel: skipOptional ? '' : educationLevel,
        courseOrClass: skipOptional ? '' : courseOrClass,
        institution: skipOptional ? '' : institution,
        semesterOrYear: skipOptional ? '' : semesterOrYear,
        dailyStudyHours,
        preferredTimeSlot,
        studyGoals: skipOptional ? '' : studyGoals,
        initialSubjects: validSubjects,
      });
      addToast({ type: 'success', title: 'Workspace ready', description: 'Your academic profile has been saved.' });
      navigate('/dashboard');
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not save onboarding',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-neutral-950 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold text-neutral-950">StudyPilot Setup</span>
          </div>
          <button
            type="button"
            onClick={() => handleFinish(true)}
            disabled={saving}
            className="text-xs font-medium text-neutral-500 hover:text-neutral-950 cursor-pointer"
          >
            Skip optional setup
          </button>
        </div>

        {/* Stepper */}
        <div className="mt-6 flex items-center gap-2 text-xs font-medium">
          {[
            { num: 1, label: 'Academic Profile' },
            { num: 2, label: 'Subjects & Exams' },
            { num: 3, label: 'Study Routine & Goals' },
          ].map((item) => (
            <div
              key={item.num}
              className={`flex flex-1 items-center gap-2 rounded-lg border px-3 py-2 ${
                step === item.num
                  ? 'border-blue-600 bg-blue-50/50 text-blue-700'
                  : step > item.num
                    ? 'border-neutral-200 bg-neutral-50 text-neutral-900'
                    : 'border-neutral-200 bg-white text-neutral-400'
              }`}
            >
              <span className="font-mono text-[11px]">
                {step > item.num ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : `0${item.num}`}
              </span>
              <span className="truncate">{item.label}</span>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-neutral-950">
                  Tell us about your studies
                </h2>
                <p className="mt-1 text-sm text-neutral-500">
                  Personalize your dashboard and study planner. Optional fields can be filled anytime.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Student name *</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Education level</label>
                  <select
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {EDUCATION_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Course / Class (optional)</label>
                  <input
                    type="text"
                    value={courseOrClass}
                    onChange={(e) => setCourseOrClass(e.target.value)}
                    placeholder="e.g., B.Tech Computer Science / Class 12"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>College / School (optional)</label>
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="Institution name"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Semester / Academic year (optional)</label>
                  <input
                    type="text"
                    value={semesterOrYear}
                    onChange={(e) => setSemesterOrYear(e.target.value)}
                    placeholder="e.g., Semester 4 / 2026"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <Button onClick={() => setStep(2)}>
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-neutral-950">
                    Add your current subjects (optional)
                  </h2>
                  <p className="mt-1 text-sm text-neutral-500">
                    Add subjects and upcoming exam dates now, or skip and add them later.
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={addSubjectRow} disabled={subjects.length >= 8}>
                  <Plus className="h-3.5 w-3.5" />
                  Add row
                </Button>
              </div>

              <div className="space-y-3">
                {subjects.map((sub, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2.5 rounded-xl border border-neutral-200 p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] font-medium text-neutral-500">
                        Subject name
                      </label>
                      <input
                        type="text"
                        value={sub.name}
                        onChange={(e) => updateSubjectRow(idx, { name: e.target.value })}
                        placeholder="e.g., Data Structures"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-medium text-neutral-500">
                        Code
                      </label>
                      <input
                        type="text"
                        value={sub.code}
                        onChange={(e) => updateSubjectRow(idx, { code: e.target.value })}
                        placeholder="CS201"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-medium text-neutral-500">
                        Exam date
                      </label>
                      <input
                        type="date"
                        value={sub.examDate}
                        onChange={(e) => updateSubjectRow(idx, { examDate: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="flex items-end justify-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() => removeSubjectRow(idx)}
                        disabled={subjects.length === 1}
                        aria-label="Remove subject row"
                        className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-4">
                <Button variant="secondary" onClick={() => setStep(1)}>
                  Back
                </Button>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => setStep(3)}>
                    Skip
                  </Button>
                  <Button onClick={() => setStep(3)}>
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-neutral-950">
                  Daily study schedule & goals
                </h2>
                <p className="mt-1 text-sm text-neutral-500">
                  Used as defaults by the Smart Study Planner and Overview metrics.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS}>Available daily study hours</label>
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
                  <label className={LABEL_CLASS}>Preferred study window</label>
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
                <label className={LABEL_CLASS}>Study goals (optional)</label>
                <textarea
                  rows={3}
                  value={studyGoals}
                  onChange={(e) => setStudyGoals(e.target.value)}
                  placeholder="e.g., Finish core algorithms syllabus 2 weeks before finals and keep attendance above 85%."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex items-center justify-between pt-4">
                <Button variant="secondary" onClick={() => setStep(2)}>
                  Back
                </Button>
                <Button onClick={() => handleFinish(false)} disabled={saving}>
                  {saving ? 'Saving workspace...' : 'Complete Setup'}
                  <Check className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
