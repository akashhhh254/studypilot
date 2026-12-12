import React, { useMemo, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar as CalendarIcon,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Settings,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useStudyPilot } from '../../context/StudyPilotContext';
import { ToastContainer } from '../ui/Primitives';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Core Workspace',
    items: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
      { to: '/subjects', label: 'My Subjects', icon: BookOpen },
      { to: '/syllabus', label: 'Syllabus Manager', icon: ListChecks },
      { to: '/planner', label: 'Smart Study Planner', icon: CalendarClock },
      { to: '/calendar', label: 'Calendar', icon: CalendarIcon },
    ],
  },
  {
    title: 'Execution & Study',
    items: [
      { to: '/assignments', label: 'Assignments', icon: CheckSquare },
      { to: '/notes', label: 'Notes & PDF Library', icon: FileText },
      { to: '/mock-tests', label: 'Mock Tests', icon: ClipboardCheck },
      { to: '/quiz', label: 'Quizzes & Practice', icon: HelpCircle },
      { to: '/revision', label: 'Revision Center', icon: RefreshCw },
      { to: '/focus', label: 'Focus Mode', icon: Clock },
    ],
  },
  {
    title: 'Academic Records',
    items: [
      { to: '/attendance', label: 'Attendance', icon: UserCheck },
      { to: '/grades', label: 'Marks & Grades', icon: Award },
      { to: '/expenses', label: 'Fee & Expense Tracker', icon: Wallet },
      { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const {
    profile,
    user,
    sidebarCollapsed,
    setSidebarCollapsed,
    logout,
    subjects,
    topics,
    tasks,
    notes,
    events,
    addToast,
  } = useStudyPilot();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const navigate = useNavigate();

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ id: string; label: string; category: string; route: string }> = [];

    subjects
      .filter((s) => s.name.toLowerCase().includes(q) || (s.code ?? '').toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((s) =>
        results.push({ id: s.id, label: `${s.code ? `${s.code} · ` : ''}${s.name}`, category: 'Subject', route: '/subjects' })
      );

    topics
      .filter((t) => t.title.toLowerCase().includes(q) || t.chapterName.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((t) =>
        results.push({ id: t.id, label: t.title, category: 'Syllabus', route: '/syllabus' })
      );

    tasks
      .filter((t) => t.title.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((t) =>
        results.push({ id: t.id, label: t.title, category: 'Assignment', route: '/assignments' })
      );

    notes
      .filter((n) => n.title.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((n) =>
        results.push({ id: n.id, label: n.title, category: n.hasPdf ? 'PDF Note' : 'Note', route: '/notes' })
      );

    events
      .filter((e) => e.title.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((e) =>
        results.push({ id: e.id, label: `${e.title} (${e.date})`, category: 'Calendar', route: '/calendar' })
      );

    return results.slice(0, 10);
  }, [searchQuery, subjects, topics, tasks, notes, events]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch {
      addToast({ type: 'error', title: 'Could not log out' });
    }
  };

  const displayName = profile?.fullName || user?.displayName || 'Student';
  const displayEmail = profile?.email || user?.email || '';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const renderNavLinks = (compact = false) => (
    <div className="space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          {!compact && (
            <p className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-wider text-neutral-400">
              {group.title}
            </p>
          )}
          <nav className="space-y-0.5" aria-label={group.title}>
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  title={compact ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-950'
                    } ${compact ? 'justify-center px-2' : ''}`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!compact && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-neutral-950 flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-r border-neutral-200 bg-white transition-all duration-200 no-print ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-4">
          <NavLink to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            {!sidebarCollapsed && (
              <span className="font-display text-base font-bold tracking-tight text-neutral-950">
                StudyPilot
              </span>
            )}
          </NavLink>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">{renderNavLinks(sidebarCollapsed)}</div>

        <div className="border-t border-neutral-200 p-3">
          {!sidebarCollapsed ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-neutral-50/70 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-neutral-950">{displayName}</p>
                <p className="truncate text-[11px] text-neutral-500">{displayEmail}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Log out"
                aria-label="Log out"
                className="rounded-md p-1.5 text-neutral-500 hover:bg-white hover:text-rose-600 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              aria-label="Log out"
              className="flex w-full items-center justify-center rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 hover:text-rose-600 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden no-print">
          <div className="fixed inset-0 bg-neutral-950/35" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex w-72 max-w-[85vw] flex-col border-r border-neutral-200 bg-white">
            <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <span className="font-display text-base font-bold text-neutral-950">StudyPilot</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">{renderNavLinks(false)}</div>
            <div className="border-t border-neutral-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-neutral-950">{displayName}</p>
                  <p className="truncate text-[11px] text-neutral-500">{displayEmail}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Log out
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-neutral-200 bg-white/95 px-4 sm:px-6 backdrop-blur-sm no-print">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-neutral-200 p-2 text-neutral-700 hover:bg-neutral-50 md:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="relative w-56 sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search subjects, syllabus, notes..."
                className="w-full rounded-lg border border-neutral-200 bg-white py-1.5 pl-9 pr-3 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {searchFocused && searchQuery.trim() && (
                <div className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-neutral-200 bg-white p-1.5 shadow-lg">
                  {searchResults.length === 0 ? (
                    <p className="px-3 py-4 text-center text-xs text-neutral-500">
                      No matching records found.
                    </p>
                  ) : (
                    searchResults.map((res) => (
                      <button
                        key={`${res.category}-${res.id}`}
                        type="button"
                        onMouseDown={() => {
                          navigate(res.route);
                          setSearchQuery('');
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-neutral-50 cursor-pointer"
                      >
                        <span className="truncate font-medium text-neutral-900">{res.label}</span>
                        <span className="ml-2 shrink-0 text-xs text-neutral-400">{res.category}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <NavLink
              to="/focus"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <Clock className="h-3.5 w-3.5 text-blue-600" />
              Focus Timer
            </NavLink>
            <NavLink
              to="/settings"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-800 hover:border-blue-600"
              title={`${displayName} — Settings`}
            >
              {initials || 'ST'}
            </NavLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col gap-3 border-b border-neutral-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
                {title}
              </h1>
              {subtitle && <p className="mt-1 text-sm text-neutral-500">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2.5 no-print">{actions}</div>}
          </div>

          {children}
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
