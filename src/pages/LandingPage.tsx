import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Clock,
  FileText,
  GraduationCap,
  HelpCircle,
  ListChecks,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { SplashScreen } from '../components/SplashScreen';
import { useStudyPilot } from '../context/StudyPilotContext';

const FEATURES = [
  {
    icon: BookOpen,
    title: 'Subjects & Syllabus Manager',
    desc: 'Organize courses, chapters, subtopics, priorities, difficulty levels, and exam deadlines in one structured hierarchy.',
  },
  {
    icon: CalendarClock,
    title: 'Smart Study Planner',
    desc: 'Generate conflict-free daily study blocks aligned with exam proximity, topic difficulty, rest breaks, and revision cycles.',
  },
  {
    icon: CheckSquare,
    title: 'Assignments & Academic Calendar',
    desc: 'Track deadlines, due dates, overdue alerts, and upcoming exams across unified monthly and weekly views.',
  },
  {
    icon: FileText,
    title: 'Notes & Built-in PDF Library',
    desc: 'Write formatted subject notes and upload PDF textbooks or handouts for distraction-free in-browser reading.',
  },
  {
    icon: HelpCircle,
    title: 'Topic Quizzes & Revision Center',
    desc: 'Practice multiple-choice questions, flip active-recall flashcards, and advance spaced revision schedules.',
  },
  {
    icon: UserCheck,
    title: 'Attendance, Grades & Expenses',
    desc: 'Monitor subject-wise attendance targets, exam mark trends, tuition or book fees, and real-time analytics reports.',
  },
];

const USE_CASES = [
  {
    audience: 'School & High School Students',
    summary: 'Balance daily homework, unit tests, textbook PDFs, and board exam syllabi without scattered sticky notes.',
  },
  {
    audience: 'Engineering & Technical Majors',
    summary: 'Break heavy lab courses, problem sets, and multi-chapter technical syllabi into scheduled daily study sessions.',
  },
  {
    audience: 'College & University Undergraduates',
    summary: 'Monitor semester attendance thresholds, assignment deadlines, exam marks, and semester fee records together.',
  },
  {
    audience: 'Competitive Exam Aspirants',
    summary: 'Prioritize high-weightage syllabus topics, enforce spaced revision intervals, and track timed focus streaks.',
  },
];

const FAQS = [
  {
    q: 'How does StudyPilot organize my academic data?',
    a: 'Every student workspace is tied to your Firebase account. Your subjects, syllabus topics, schedules, assignments, flashcards, attendance logs, grades, and expenses stay securely synced to your private account.',
  },
  {
    q: 'Are my uploaded PDF notes stored privately?',
    a: 'Yes. PDF documents are parsed locally in your browser using PDF.js and stored in your browser IndexedDB scoped to your account, while note titles, extracted text, and tags sync with your workspace.',
  },
  {
    q: 'Does the Smart Study Planner work without AI?',
    a: 'Yes. The Smart Study Planner uses a deterministic scheduling algorithm that weighs exam dates, subject and topic priorities, difficulty buffers, and your daily study capacity.',
  },
  {
    q: 'Can I track attendance and academic expenses alongside studying?',
    a: 'Yes. StudyPilot includes dedicated modules for subject-wise attendance targets, marks and grade trends, and tuition, book, or exam fee tracking alongside your daily planner.',
  },
  {
    q: 'How do I switch from onboarding to editing my semester plan?',
    a: 'Onboarding sets up your initial academic profile, daily hours, and starting subjects. Afterward you can add, edit, or reorganize everything freely across any module.',
  },
];

export function LandingPage() {
  const { user, profile } = useStudyPilot();
  const [showSplash, setShowSplash] = useState(() => {
    try {
      return sessionStorage.getItem('studypilot_splash_seen') !== '1';
    } catch {
      return false;
    }
  });
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleSplashComplete = useCallback(() => {
    try {
      sessionStorage.setItem('studypilot_splash_seen', '1');
    } catch {
      // ignore storage failure
    }
    setShowSplash(false);
  }, []);

  const appTarget = user
    ? profile?.onboardingCompleted
      ? '/dashboard'
      : '/onboarding'
    : '/register';

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      <AnimatePresence>
        {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
      </AnimatePresence>

      {/* Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-neutral-950">
              StudyPilot
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-neutral-600 md:flex">
            <a href="#why" className="hover:text-neutral-950">
              Why StudyPilot
            </a>
            <a href="#features" className="hover:text-neutral-950">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-neutral-950">
              How It Works
            </a>
            <a href="#use-cases" className="hover:text-neutral-950">
              Use Cases
            </a>
            <a href="#faq" className="hover:text-neutral-950">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to={appTarget}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-neutral-100 bg-white pt-16 pb-20 sm:pt-24 sm:pb-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
              All-in-one academic workspace
            </p>
            <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-neutral-950 sm:text-5xl lg:text-6xl lg:leading-[1.1]">
              Your Study Life, Organized. Your Future, Accelerated.
            </h1>
            <p className="mt-6 text-base leading-relaxed text-neutral-600 sm:text-lg">
              StudyPilot brings your subjects, syllabus chapters, study schedules, assignments, PDF
              notes, practice quizzes, spaced revision, attendance, grades, and expenses into one
              clean workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={appTarget}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-6 py-3 text-sm font-semibold text-neutral-900 hover:bg-neutral-50"
              >
                Login to Account
              </Link>
            </div>
          </div>

          {/* Product Preview Illustration */}
          <div className="mt-14 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                <span className="ml-2 text-xs font-medium text-neutral-500">
                  StudyPilot Workspace Preview
                </span>
              </div>
              <span className="text-xs text-neutral-400">Synced per student account</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Mock Sidebar */}
              <div className="hidden border-r border-neutral-200 bg-white p-4 lg:col-span-3 lg:block">
                <div className="space-y-1">
                  {[
                    { label: 'Overview', icon: GraduationCap, active: true },
                    { label: 'My Subjects', icon: BookOpen, active: false },
                    { label: 'Syllabus Manager', icon: ListChecks, active: false },
                    { label: 'Smart Study Planner', icon: CalendarClock, active: false },
                    { label: 'Calendar', icon: Calendar, active: false },
                    { label: 'Assignments', icon: CheckSquare, active: false },
                    { label: 'Notes & PDF Library', icon: FileText, active: false },
                    { label: 'Revision Center', icon: RefreshCw, active: false },
                    { label: 'Attendance & Grades', icon: Award, active: false },
                    { label: 'Focus Mode', icon: Clock, active: false },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium ${
                          item.active
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-neutral-600'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{item.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mock Dashboard Content */}
              <div className="p-6 lg:col-span-9">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-xl border border-neutral-200 bg-white p-4">
                    <p className="text-xs text-neutral-500">Syllabus Completed</p>
                    <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-950">
                      68%
                    </p>
                    <p className="mt-1 text-[11px] text-neutral-500">24 of 35 topics</p>
                  </div>
                  <div className="rounded-xl border border-neutral-200 bg-white p-4">
                    <p className="text-xs text-neutral-500">Today&apos;s Study Plan</p>
                    <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-950">
                      3h 20m
                    </p>
                    <p className="mt-1 text-[11px] text-blue-600">3 focused blocks</p>
                  </div>
                  <div className="rounded-xl border border-neutral-200 bg-white p-4">
                    <p className="text-xs text-neutral-500">Attendance Rate</p>
                    <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-950">
                      88%
                    </p>
                    <p className="mt-1 text-[11px] text-emerald-700">Above 75% target</p>
                  </div>
                  <div className="rounded-xl border border-neutral-200 bg-white p-4">
                    <p className="text-xs text-neutral-500">Upcoming Exams</p>
                    <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-950">
                      2
                    </p>
                    <p className="mt-1 text-[11px] text-neutral-500">Next in 9 days</p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-neutral-200 bg-white p-4">
                    <h3 className="text-sm font-semibold text-neutral-950">
                      Scheduled Study Blocks
                    </h3>
                    <div className="mt-3 divide-y divide-neutral-100 text-xs">
                      <div className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-medium text-neutral-900">
                            Graph Traversal & Shortest Paths
                          </p>
                          <p className="text-neutral-500">Algorithms · 18:00 · 60 min</p>
                        </div>
                        <span className="font-medium text-blue-600">Scheduled</span>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-medium text-neutral-900">
                            Thermodynamic Entropy Revision
                          </p>
                          <p className="text-neutral-500">Physics · 19:10 · 25 min</p>
                        </div>
                        <span className="font-medium text-emerald-700">Revision</span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-neutral-200 bg-white p-4">
                    <h3 className="text-sm font-semibold text-neutral-950">
                      Pending Assignments & Deadlines
                    </h3>
                    <div className="mt-3 divide-y divide-neutral-100 text-xs">
                      <div className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-medium text-neutral-900">
                            Operating Systems Lab Report
                          </p>
                          <p className="text-neutral-500">Due in 2 days · High priority</p>
                        </div>
                        <CheckCircle2 className="h-4 w-4 text-neutral-300" />
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-medium text-neutral-900">
                            Linear Algebra Problem Set 4
                          </p>
                          <p className="text-neutral-500">Due in 5 days · Medium priority</p>
                        </div>
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why StudyPilot */}
      <section id="why" className="border-b border-neutral-100 bg-white py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
              Why StudyPilot
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-neutral-950">
              Replace fragmented apps with one structured academic system.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-neutral-600">
              Most students juggle separate tools for notes, calendars, to-do lists, PDF handouts,
              flashcards, and attendance spreadsheets. StudyPilot connects your syllabus directly to
              your daily plan and progress metrics.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-neutral-200 bg-white p-6">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              <h3 className="mt-4 font-display text-base font-semibold text-neutral-950">
                Built around real deadlines
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                Every topic, assignment, and revision session connects directly to your exam dates and
                daily study capacity.
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-6">
              <RefreshCw className="h-5 w-5 text-blue-600" />
              <h3 className="mt-4 font-display text-base font-semibold text-neutral-950">
                Consistent active recall
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                Combine topic-wise practice quizzes, spaced revision intervals, and flashcards so
                material stays fresh before exam week.
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-6">
              <Wallet className="h-5 w-5 text-blue-600" />
              <h3 className="mt-4 font-display text-base font-semibold text-neutral-950">
                Complete semester visibility
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                Keep attendance percentages, exam marks, and educational fee payments organized in
                the same place as your coursework.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Overview */}
      <section id="features" className="border-b border-neutral-100 bg-white py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
              Platform Capabilities
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-neutral-950">
              Everything you need from syllabus setup to exam day.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-neutral-200 bg-white p-6 transition-colors hover:border-neutral-300"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-blue-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-neutral-950">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-600">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-b border-neutral-100 bg-white py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
              How It Works
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-neutral-950">
              Four clear steps to an organized semester.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Create your profile',
                desc: 'Sign up with Google or Email, set your daily study hours, and add your subjects with exam dates.',
              },
              {
                step: '02',
                title: 'Map your syllabus & notes',
                desc: 'Add chapters and topics, attach textbook PDFs, and record upcoming assignments.',
              },
              {
                step: '03',
                title: 'Generate & execute your plan',
                desc: 'Build a realistic daily study schedule and complete sessions using Focus Mode.',
              },
              {
                step: '04',
                title: 'Revise & measure progress',
                desc: 'Review flashcards, take topic quizzes, and track attendance, grades, and reports.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-neutral-200 bg-white p-6">
                <span className="font-mono text-xs font-semibold text-blue-600">{item.step}</span>
                <h3 className="mt-3 font-display text-base font-semibold text-neutral-950">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Student Use Cases */}
      <section id="use-cases" className="border-b border-neutral-100 bg-white py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
              Who Uses StudyPilot
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-neutral-950">
              Designed for every stage of academic study.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {USE_CASES.map((uc) => (
              <div key={uc.audience} className="rounded-xl border border-neutral-200 bg-white p-6">
                <h3 className="font-display text-base font-semibold text-neutral-950">
                  {uc.audience}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600">{uc.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-b border-neutral-100 bg-white py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">FAQ</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-neutral-950">
              Frequently asked questions
            </h2>
          </div>

          <div className="mt-10 divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left cursor-pointer"
                  >
                    <span className="text-sm font-semibold text-neutral-950">{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm leading-relaxed text-neutral-600">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="font-display text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl">
            Bring clarity to every study session.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-neutral-600">
            Create your StudyPilot account in seconds and start organizing your subjects, syllabus,
            schedule, notes, and progress from one place.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={appTarget}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Get Started Free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-6 py-3 text-sm font-semibold text-neutral-900 hover:bg-neutral-50"
            >
              Login
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-neutral-200 bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <div>
              <span className="font-display text-sm font-bold text-neutral-950">StudyPilot</span>
              <p className="text-xs text-neutral-500">
                Your Study Life, Organized. Your Future, Accelerated.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-neutral-500">
            <a href="#features" className="hover:text-neutral-950">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-neutral-950">
              How It Works
            </a>
            <a href="#faq" className="hover:text-neutral-950">
              FAQ
            </a>
            <Link to="/login" className="hover:text-neutral-950">
              Login
            </Link>
            <Link to="/register" className="hover:text-neutral-950">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
