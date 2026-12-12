import { Link } from 'react-router-dom';
import { ArrowLeft, GraduationCap } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-white text-neutral-950 flex flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
        <GraduationCap className="h-5 w-5" />
      </div>
      <p className="font-mono text-xs font-semibold text-blue-600">404</p>
      <h1 className="mt-2 font-display text-2xl font-bold text-neutral-950">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-neutral-500">
        The StudyPilot route you requested does not exist or has been moved.
      </p>
      <Link
        to="/dashboard"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Return to Workspace
      </Link>
    </div>
  );
}
