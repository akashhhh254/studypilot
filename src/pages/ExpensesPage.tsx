import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
  StatusIndicator,
} from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import type { ExpenseRecord } from '../types/models';
import { formatLocalDate, formatReadableDate } from '../utils/date';

const CATEGORY_LABELS: Record<ExpenseRecord['category'], string> = {
  tuition: 'Tuition Fee',
  exam: 'Exam Fee',
  books: 'Books & Materials',
  hostel: 'Hostel & Mess',
  other: 'Other Academic',
};

export function ExpensesPage() {
  const { expenses, addExpense, updateExpense, deleteExpense, addToast } = useStudyPilot();
  const today = formatLocalDate();

  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseRecord['category']>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseRecord | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseRecord['category']>('tuition');
  const [amount, setAmount] = useState(0);
  const [status, setStatus] = useState<'paid' | 'pending'>('pending');
  const [dueDate, setDueDate] = useState(today);
  const [paymentDate, setPaymentDate] = useState('');
  const [notes, setNotes] = useState('');

  const totals = useMemo(() => {
    const total = expenses.reduce((acc, e) => acc + e.amount, 0);
    const paid = expenses.filter((e) => e.status === 'paid').reduce((acc, e) => acc + e.amount, 0);
    const pending = total - paid;
    return { total, paid, pending };
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    if (categoryFilter === 'all') return expenses;
    return expenses.filter((e) => e.category === categoryFilter);
  }, [expenses, categoryFilter]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory('tuition');
    setAmount(0);
    setStatus('pending');
    setDueDate(today);
    setPaymentDate('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (exp: ExpenseRecord) => {
    setEditing(exp);
    setTitle(exp.title);
    setCategory(exp.category);
    setAmount(exp.amount);
    setStatus(exp.status);
    setDueDate(exp.dueDate || '');
    setPaymentDate(exp.paymentDate || '');
    setNotes(exp.notes || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editing) {
      await updateExpense({
        ...editing,
        title,
        category,
        amount,
        status,
        dueDate,
        paymentDate: status === 'paid' ? paymentDate || today : '',
        notes,
      });
      addToast({ type: 'success', title: 'Expense updated' });
    } else {
      await addExpense({
        title,
        category,
        amount,
        status,
        dueDate,
        paymentDate: status === 'paid' ? paymentDate || today : '',
        notes,
      });
      addToast({ type: 'success', title: 'Expense recorded' });
    }
    setModalOpen(false);
  };

  const togglePaid = async (exp: ExpenseRecord) => {
    const next = exp.status === 'paid' ? 'pending' : 'paid';
    await updateExpense({
      ...exp,
      status: next,
      paymentDate: next === 'paid' ? today : '',
    });
  };

  return (
    <AppShell
      title="Fee & Expense Tracker"
      subtitle="Track tuition fees, exam registrations, books, hostel payments, and pending due dates."
      actions={
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Fee / Expense
        </Button>
      }
    >
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Total Recorded</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-neutral-950">
            ${totals.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Paid</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-emerald-700">
            ${totals.paid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-500">Pending Balance</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-amber-700">
            ${totals.pending.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      <div className="mb-5 flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseRecord['category'])}
          className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800"
        >
          <option value="all">All Categories ({expenses.length})</option>
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      {filteredExpenses.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-5 w-5" />}
          title="No fees or expenses logged yet"
          description="Keep semester tuition, exam fees, textbooks, and hostel payments organized with due date tracking."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add First Expense
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Due / Paid Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredExpenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-neutral-50/70">
                  <td className="px-4 py-3">
                    <p className="font-medium text-neutral-950">{exp.title}</p>
                    {exp.notes && <p className="text-xs text-neutral-500">{exp.notes}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-600">
                    {CATEGORY_LABELS[exp.category]}
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-500">
                    {exp.status === 'paid' && exp.paymentDate
                      ? `Paid ${formatReadableDate(exp.paymentDate)}`
                      : exp.dueDate
                        ? `Due ${formatReadableDate(exp.dueDate)}`
                        : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-neutral-950">
                    ${exp.amount.toFixed(2)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => togglePaid(exp)}
                      className="cursor-pointer"
                      title="Toggle paid / pending"
                    >
                      <StatusIndicator status={exp.status} />
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(exp)}
                      aria-label="Edit expense"
                      className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(exp)}
                      aria-label="Delete expense"
                      className="ml-1 rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Expense' : 'Add Fee / Expense'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={LABEL_CLASS}>Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Semester 4 Tuition Installment"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseRecord['category'])}
                className={INPUT_CLASS}
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Amount *</label>
              <input
                type="number"
                min={0}
                step={0.01}
                required
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value) || 0)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'paid' | 'pending')}
                className={INPUT_CLASS}
              >
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Due date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            {status === 'paid' && (
              <div>
                <label className={LABEL_CLASS}>Payment date</label>
                <input
                  type="date"
                  value={paymentDate || today}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            )}
          </div>

          <div>
            <label className={LABEL_CLASS}>Notes (optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Receipt reference or payment method"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Save Expense'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Expense"
        message={`Remove "${deleteTarget?.title}"?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteExpense(deleteTarget.id);
          addToast({ type: 'info', title: 'Expense deleted' });
        }}
      />
    </AppShell>
  );
}
