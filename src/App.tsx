import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StudyPilotProvider, useStudyPilot } from './context/StudyPilotContext';
import { PageSkeleton } from './components/ui/Primitives';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { SubjectsPage } from './pages/SubjectsPage';
import { SyllabusPage } from './pages/SyllabusPage';
import { PlannerPage } from './pages/PlannerPage';
import { CalendarPage } from './pages/CalendarPage';
import { AssignmentsPage } from './pages/AssignmentsPage';
import { NotesLibraryPage } from './pages/NotesLibraryPage';
import { MockTestsPage } from './pages/MockTestsPage';
import { QuizPage } from './pages/QuizPage';
import { RevisionPage } from './pages/RevisionPage';
import { AttendancePage } from './pages/AttendancePage';
import { GradesPage } from './pages/GradesPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { FocusModePage } from './pages/FocusModePage';
import { SettingsPage } from './pages/SettingsPage';
import { PortfolioFooterPreviewPage } from './pages/PortfolioFooterPreviewPage';
import { NotFoundPage } from './pages/NotFoundPage';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, profile, authReady, profileReady } = useStudyPilot();

  if (!authReady || (user && !profileReady)) {
    return (
      <div className="min-h-screen bg-white p-8">
        <div className="mx-auto max-w-5xl">
          <PageSkeleton />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (profile && !profile.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudyPilotProvider>
        <BrowserRouter>
          <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/portfolio-footer" element={<PortfolioFooterPreviewPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />

          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <DashboardPage />
              </RequireAuth>
            }
          />
          <Route
            path="/subjects"
            element={
              <RequireAuth>
                <SubjectsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/syllabus"
            element={
              <RequireAuth>
                <SyllabusPage />
              </RequireAuth>
            }
          />
          <Route
            path="/planner"
            element={
              <RequireAuth>
                <PlannerPage />
              </RequireAuth>
            }
          />
          <Route
            path="/calendar"
            element={
              <RequireAuth>
                <CalendarPage />
              </RequireAuth>
            }
          />
          <Route
            path="/assignments"
            element={
              <RequireAuth>
                <AssignmentsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/notes"
            element={
              <RequireAuth>
                <NotesLibraryPage />
              </RequireAuth>
            }
          />
          <Route
            path="/mock-tests"
            element={
              <RequireAuth>
                <MockTestsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/quiz"
            element={
              <RequireAuth>
                <QuizPage />
              </RequireAuth>
            }
          />
          <Route
            path="/revision"
            element={
              <RequireAuth>
                <RevisionPage />
              </RequireAuth>
            }
          />
          <Route
            path="/attendance"
            element={
              <RequireAuth>
                <AttendancePage />
              </RequireAuth>
            }
          />
          <Route
            path="/grades"
            element={
              <RequireAuth>
                <GradesPage />
              </RequireAuth>
            }
          />
          <Route
            path="/expenses"
            element={
              <RequireAuth>
                <ExpensesPage />
              </RequireAuth>
            }
          />
          <Route
            path="/analytics"
            element={
              <RequireAuth>
                <AnalyticsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/focus"
            element={
              <RequireAuth>
                <FocusModePage />
              </RequireAuth>
            }
          />
          <Route
            path="/settings"
            element={
              <RequireAuth>
                <SettingsPage />
              </RequireAuth>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </StudyPilotProvider>
    </ErrorBoundary>
  );
}
