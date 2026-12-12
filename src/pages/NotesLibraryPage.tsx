import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  FileUp,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
} from '../components/ui/Primitives';
import { useStudyPilot } from '../context/StudyPilotContext';
import { getPdfBlob } from '../db/pdfBlobStore';
import { requestNoteSummary } from '../services/aiService';
import { renderPdfPageToCanvas } from '../services/pdfService';
import type { NoteRecord } from '../types/models';

export function NotesLibraryPage() {
  const {
    user,
    subjects,
    notes,
    aiAvailable,
    createTextNote,
    updateNote,
    uploadPdfNote,
    deleteNote,
    addToast,
  } = useStudyPilot();

  const [subjectFilter, setSubjectFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedNote, setSelectedNote] = useState<NoteRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NoteRecord | null>(null);

  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteRecord | null>(null);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [content, setContent] = useState('');

  const [uploadingPdf, setUploadingPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // PDF Canvas Reader state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(1);
  const [pdfMissingLocally, setPdfMissingLocally] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  const [summaryModal, setSummaryModal] = useState<{
    loading: boolean;
    text: string;
    error: string;
  } | null>(null);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (subjectFilter !== 'all' && n.subjectId !== subjectFilter) return false;
      if (
        q &&
        !n.title.toLowerCase().includes(q) &&
        !n.content.toLowerCase().includes(q) &&
        !(n.tags || []).some((t) => t.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [notes, subjectFilter, search]);

  useEffect(() => {
    if (!selectedNote) return;
    const latest = notes.find((n) => n.id === selectedNote.id);
    if (latest) setSelectedNote(latest);
    else setSelectedNote(null);
  }, [notes, selectedNote]);

  useEffect(() => {
    let active = true;
    async function loadPdf() {
      if (!selectedNote?.hasPdf || !user || !canvasRef.current) {
        setPdfMissingLocally(false);
        return;
      }
      setPdfLoading(true);
      setPdfMissingLocally(false);
      try {
        const blob = await getPdfBlob(user.uid, selectedNote.id);
        if (!active) return;
        if (!blob) {
          setPdfMissingLocally(true);
          return;
        }
        const { totalPages } = await renderPdfPageToCanvas(blob, pdfPage, canvasRef.current, 1.25);
        if (active) setPdfTotalPages(totalPages);
      } catch (err) {
        console.error(err);
        if (active) setPdfMissingLocally(true);
      } finally {
        if (active) setPdfLoading(false);
      }
    }
    void loadPdf();
    return () => {
      active = false;
    };
  }, [selectedNote, pdfPage, user]);

  const openCreateNote = () => {
    setEditingNote(null);
    setTitle('');
    setSubjectId(subjects[0]?.id || '');
    setTagsInput('');
    setContent('');
    setNoteModalOpen(true);
  };

  const openEditNote = (note: NoteRecord) => {
    setEditingNote(note);
    setTitle(note.title);
    setSubjectId(note.subjectId || '');
    setTagsInput((note.tags || []).join(', '));
    setContent(note.content);
    setNoteModalOpen(true);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (editingNote) {
      await updateNote({
        ...editingNote,
        title,
        subjectId,
        tags,
        content,
      });
      addToast({ type: 'success', title: 'Note updated' });
    } else {
      await createTextNote({ title, subjectId, tags, content });
      addToast({ type: 'success', title: 'Note saved' });
    }
    setNoteModalOpen(false);
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    try {
      await uploadPdfNote(file, subjectFilter !== 'all' ? subjectFilter : subjects[0]?.id);
      addToast({ type: 'success', title: 'PDF uploaded and indexed' });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'PDF upload failed',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setUploadingPdf(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownloadPdf = async (note: NoteRecord) => {
    if (!user) return;
    const blob = await getPdfBlob(user.uid, note.id);
    if (!blob) {
      addToast({
        type: 'error',
        title: 'PDF binary not found on this device',
        description: 'IndexedDB stores uploaded PDF files locally per browser.',
      });
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = note.fileName || `${note.title}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSummarize = async (note: NoteRecord) => {
    setSummaryModal({ loading: true, text: '', error: '' });
    try {
      const summary = await requestNoteSummary({ title: note.title, content: note.content });
      setSummaryModal({ loading: false, text: summary, error: '' });
    } catch (err) {
      setSummaryModal({
        loading: false,
        text: '',
        error: err instanceof Error ? err.message : 'Unable to summarize note.',
      });
    }
  };

  return (
    <AppShell
      title="Notes & PDF Library"
      subtitle="Write structured subject notes and upload PDF textbooks or lecture slides for in-browser reading."
      actions={
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handlePdfUpload}
            className="hidden"
          />
          <Button
            variant="secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingPdf}
          >
            <FileUp className="h-4 w-4" />
            {uploadingPdf ? 'Indexing PDF...' : 'Upload PDF'}
          </Button>
          <Button onClick={openCreateNote}>
            <Plus className="h-4 w-4" />
            New Note
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Notes Sidebar List */}
        <div className="space-y-4 lg:col-span-4">
          <div className="space-y-2.5 rounded-xl border border-neutral-200 bg-white p-4">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles, text, or tags..."
              className={INPUT_CLASS}
            />
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="all">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {filteredNotes.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No notes or PDFs yet"
              description="Create a text note or upload a PDF document to build your study library."
            />
          ) : (
            <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
              {filteredNotes.map((note) => {
                const subj = note.subjectId ? subjectMap.get(note.subjectId) : undefined;
                const active = selectedNote?.id === note.id;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => {
                      setSelectedNote(note);
                      setPdfPage(1);
                    }}
                    className={`w-full p-4 text-left transition-colors cursor-pointer ${
                      active ? 'bg-blue-50/60' : 'hover:bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-neutral-950">{note.title}</p>
                      <span className="shrink-0 text-[11px] font-medium text-neutral-500">
                        {note.hasPdf ? `${note.pageCount || 1}p PDF` : 'Note'}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-neutral-500">
                      {subj ? `${subj.name} · ` : ''}
                      {(note.tags || []).length > 0 ? (note.tags || []).join(', ') : 'No tags'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Viewer Pane */}
        <div className="lg:col-span-8">
          {!selectedNote ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="Select a note or PDF to view"
              description="Choose an item from your library or create a new note / upload a PDF document."
            />
          ) : (
            <div className="rounded-xl border border-neutral-200 bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-neutral-950">
                    {selectedNote.title}
                  </h2>
                  <p className="mt-1 text-xs text-neutral-500">
                    {selectedNote.subjectId && subjectMap.get(selectedNote.subjectId)?.name
                      ? `${subjectMap.get(selectedNote.subjectId)?.name} · `
                      : ''}
                    {selectedNote.hasPdf
                      ? `${selectedNote.fileName} (${Math.round((selectedNote.fileSize || 0) / 1024)} KB)`
                      : 'Text Note'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {aiAvailable && selectedNote.content.trim().length > 40 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleSummarize(selectedNote)}
                    >
                      <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                      Summarize
                    </Button>
                  )}
                  {selectedNote.hasPdf && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleDownloadPdf(selectedNote)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditNote(selectedNote)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteTarget(selectedNote)}
                    className="text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {selectedNote.hasPdf && (
                <div className="mt-5">
                  {pdfMissingLocally ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                      The binary PDF file is stored in browser IndexedDB on the device where it was
                      uploaded. Extracted text preview is still shown below.
                    </div>
                  ) : (
                    <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs font-medium text-neutral-600 tabular-nums">
                          Page {pdfPage} of {pdfTotalPages}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={pdfPage <= 1 || pdfLoading}
                            onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                            Prev
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={pdfPage >= pdfTotalPages || pdfLoading}
                            onClick={() => setPdfPage((p) => Math.min(pdfTotalPages, p + 1))}
                          >
                            Next
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="flex justify-center overflow-x-auto bg-white p-2 rounded-lg border border-neutral-200">
                        <canvas ref={canvasRef} className="max-w-full" />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  {selectedNote.hasPdf ? 'Extracted Text & Notes' : 'Note Content'}
                </h3>
                <div className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">
                  {selectedNote.content || 'No text content yet.'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        title={editingNote ? 'Edit Note' : 'Create Study Note'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveNote} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Note title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Dijkstra & Bellman-Ford Summary"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Subject</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Tags (comma-separated)</label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="algorithms, exam-prep, formulas"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Notes content</label>
            <textarea
              rows={8}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write lecture notes, key formulas, or definitions..."
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNoteModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingNote ? 'Save Note' : 'Create Note'}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(summaryModal)}
        onClose={() => setSummaryModal(null)}
        title="Note Summary"
      >
        {summaryModal?.loading ? (
          <p className="py-6 text-sm text-neutral-500">Summarizing study note...</p>
        ) : summaryModal?.error ? (
          <p className="text-sm text-rose-700">{summaryModal.error}</p>
        ) : (
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">
            {summaryModal?.text}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Note"
        message={`Delete "${deleteTarget?.title}"?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteNote(deleteTarget.id);
          if (selectedNote?.id === deleteTarget.id) setSelectedNote(null);
          addToast({ type: 'info', title: 'Note deleted' });
        }}
      />
    </AppShell>
  );
}
