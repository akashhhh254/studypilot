# StudyPilot

**Your Study Life, Organized. Your Future, Accelerated.**

StudyPilot is an all-in-one academic productivity web application built with React, TypeScript, Tailwind CSS, Express, Firebase Authentication, Cloud Firestore, PDF.js, IndexedDB, and Recharts.

## Implemented Features

- **Splash & Public Landing Page (`/`)**: Pure white editorial presentation with product preview, core value propositions, feature overview, student use cases, FAQ, and login/registration entry points.
- **Firebase Authentication (`/login`, `/register`, `/forgot-password`)**: Real Google Sign-In, Email & Password registration/login, password reset emails, and session persistence.
- **First-Time Onboarding (`/onboarding`)**: Collects student details, daily study capacity, goals, and initial subjects/exam dates.
- **Core Academic Workspace**:
  - **Overview (`/dashboard`)**: Live study streak, syllabus progress, today's sessions, assignments due, upcoming exams, and quick actions.
  - **My Subjects (`/subjects`)**: Subject CRUD, exam countdowns, target hours, and completion tracking.
  - **Syllabus Manager (`/syllabus`)**: Chapters, subtopics, priorities, difficulty buffers, completion status, and revision flags.
  - **Smart Study Planner (`/planner`)**: Deterministic conflict-free study block generation with rest breaks, revision blocks, and unscheduled capacity alerts.
  - **Calendar (`/calendar`)**: Monthly & weekly views combining exams, assignments, study sessions, and custom reminders.
  - **Assignments (`/assignments`)**: Task tracking, priorities, and overdue detection.
  - **Notes & PDF Library (`/notes`)**: Rich text notes + local IndexedDB PDF storage with PDF.js canvas rendering.
  - **Quizzes & Practice (`/quiz`)**: 4-option MCQ builder, practice runner, scoring, explanations, and attempt history.
  - **Revision Center (`/revision`)**: Spaced-repetition topic reviews (`1d → 3d → 7d → 14d → 30d`) and active-recall flashcards.
  - **Attendance (`/attendance`)**: Subject-wise percentage calculation and safe/required class guidance.
  - **Marks & Grades (`/grades`)**: Exam score logging and Recharts trend visualization.
  - **Fee & Expense Tracker (`/expenses`)**: Tuition, exam, book, and hostel fee tracking with paid/pending balances.
  - **Analytics & Reports (`/analytics`)**: Real metrics, charts, and printable/PDF report export.
  - **Focus Mode (`/focus`)**: Pomodoro (`25/5`), Deep Work (`50/10`), and custom timers logging completed study sessions directly to Firestore.
  - **Settings (`/settings`)**: Profile editing, JSON backup export, and sign-out.

## Firebase Setup & Required Console Steps

1. Firebase project (`omega-hallway-4xfhk`) and named Cloud Firestore database (`ai-studio-studypilot-a6d4e115-201b-4182-8ab5-902d057c5ffd`) are configured via `/firebase-applet-config.json` and protected by `/firestore.rules`.
2. **Google Sign-In** is enabled automatically.
3. **Email/Password Sign-In**: If `auth/operation-not-allowed` appears during email signup/login, open [Firebase Console](https://console.firebase.google.com/project/omega-hallway-4xfhk/authentication/providers) -> **Authentication -> Sign-in method** -> enable **Email/Password**.
4. **Optional AI Features**: Set `GEMINI_API_KEY` in the server environment to enable optional topic explanations, note summaries, quiz generation, and study strategy advice. All core planning, tracking, and analytics work without AI.

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm start
```
