import React, { useEffect } from 'react';
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import type { PriorityLevel, SubjectColorToken } from '../../types/models';
import { useStudyPilot } from '../../context/StudyPilotContext';

export const SUBJECT_COLOR_CLASSES: Record<
  SubjectColorToken,
  { dot: string; text: string; bg: string; border: string; hex: string }
> = {
  blue: {
    dot: 'bg-blue-600',
    text: 'text-blue-700',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    hex: '#2563EB',
  },
  slate: {
    dot: 'bg-neutral-700',
    text: 'text-neutral-800',
    bg: 'bg-neutral-100',
    border: 'border-neutral-300',
    hex: '#334155',
  },
  emerald: {
    dot: 'bg-emerald-600',
    text: 'text-emerald-700',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    hex: '#059669',
  },
  amber: {
    dot: 'bg-amber-600',
    text: 'text-amber-700',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    hex: '#D97706',
  },
  rose: {
    dot: 'bg-rose-600',
    text: 'text-rose-700',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    hex: '#E11D48',
  },
  indigo: {
    dot: 'bg-indigo-600',
    text: 'text-indigo-700',
    bg: 'bg-indigo-50',
    border: 'border-indigo-200',
    hex: '#4F46E5',
  },
  teal: {
    dot: 'bg-teal-600',
    text: 'text-teal-700',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
    hex: '#0D9488',
  },
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer';
  const variants = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700',
    secondary: 'bg-white text-neutral-900 border border-neutral-200 hover:bg-neutral-50 hover:border-neutral-300',
    ghost: 'bg-transparent text-neutral-700 hover:bg-neutral-100',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
  };
  const sizes = {
    sm: 'text-xs px-3 py-1.5',
    md: 'text-sm px-4 py-2',
    lg: 'text-sm px-5 py-2.5',
  };

  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/35 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-xl border border-neutral-200 bg-white p-6 shadow-xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-neutral-100 pb-4">
          <div>
            <h2 id="modal-title" className="font-display text-lg font-semibold text-neutral-950">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-neutral-500">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Delete',
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-neutral-600">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={async () => {
            await onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-neutral-600">
        {icon}
      </div>
      <h3 className="font-display text-base font-semibold text-neutral-950">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-neutral-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-56 rounded-lg bg-neutral-100" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 rounded-xl border border-neutral-200 bg-neutral-50" />
        ))}
      </div>
      <div className="h-64 rounded-xl border border-neutral-200 bg-neutral-50" />
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast } = useStudyPilot();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2 no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
          ) : (
            <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
          );
        return (
          <div
            key={toast.id}
            className="flex items-start gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 shadow-lg"
          >
            {icon}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-neutral-950">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-neutral-500">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function PriorityText({ priority }: { priority: PriorityLevel }) {
  const cls =
    priority === 'high'
      ? 'text-rose-700 font-medium'
      : priority === 'medium'
        ? 'text-amber-700 font-medium'
        : 'text-neutral-500';
  const label = priority === 'high' ? 'High priority' : priority === 'medium' ? 'Medium priority' : 'Low priority';
  return <span className={`text-xs ${cls}`}>{label}</span>;
}

export function StatusIndicator({
  status,
  label,
}: {
  status: 'completed' | 'in_progress' | 'pending' | 'overdue' | 'paid' | 'present' | 'absent';
  label?: string;
}) {
  const map: Record<string, { dot: string; text: string; defaultLabel: string }> = {
    completed: { dot: 'bg-emerald-600', text: 'text-emerald-700', defaultLabel: 'Completed' },
    paid: { dot: 'bg-emerald-600', text: 'text-emerald-700', defaultLabel: 'Paid' },
    present: { dot: 'bg-emerald-600', text: 'text-emerald-700', defaultLabel: 'Present' },
    in_progress: { dot: 'bg-blue-600', text: 'text-blue-700', defaultLabel: 'In progress' },
    pending: { dot: 'bg-neutral-400', text: 'text-neutral-600', defaultLabel: 'Pending' },
    overdue: { dot: 'bg-rose-600', text: 'text-rose-700', defaultLabel: 'Overdue' },
    absent: { dot: 'bg-rose-600', text: 'text-rose-700', defaultLabel: 'Absent' },
  };
  const item = map[status] ?? map.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${item.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${item.dot}`} />
      {label ?? item.defaultLabel}
    </span>
  );
}

export const INPUT_CLASS =
  'w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15';

export const LABEL_CLASS = 'mb-1.5 block text-xs font-medium text-neutral-700';
