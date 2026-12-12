import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  FileUp,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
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
import { requestNoteSummary } from '../services/aiService';
import { MAX_PDF_SIZE_BYTES, renderPdfPageToCanvas } from '../services/pdfService';
import { loadPdfBinary } from '../services/pdfStorageService';
import type { NoteRecord } from '../types/models';
import { formatReadableDate } from '../utils/date';

function formatBytes(bytes = 0): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function NotesLibraryPage() {
  const {
    user,
    subjects,
    notes,
    aiAvailable,
    createTextNote,
    updateNote,
    markNoteOpened,
    uploadPdfNote,
    deleteNote,
    addToast,
  } = useStudyPilot();

  const [searchParams, setSearchParams] = useSearchParams();
  const selectedNoteId = searchParams.get('doc') || '';

  const [subjectFilter, setSubjectFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'title'>('newest');
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<NoteRecord | null>(null);

  // Text note modal
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteRecord | null>(null);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');

  // Upload PDF modal + progress/cancel state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pdfTitle, setPdfTitle] = useState('');
  const [pdfSubjectId, setPdfSubjectId] = useState('');
  const [pdfDescription, setPdfDescription] = useState('');
  const [pdfTagsInput, setPdfTagsInput] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const cancelUploadRef = useRef<(() => void) | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // PDF Viewer state
  const viewerContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(1);
  const [pdfScale, setPdfScale] = useState(1.2);
  const [viewerMode, setViewerMode] = useState<'canvas' | 'native'>('canvas');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pdfMissing, setPdfMissing] = useState(false);
  const [pdfLoadError, setPdfLoadError] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);

  const [summaryModal, setSummaryModal] = useState<{
    loading: boolean;
    text: string;
    error: string;
  } | null>(null);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) || null,
    [notes, selectedNoteId]
  );

  const setSelectedNoteId = (id: string | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id) next.set('doc', id);
      else next.delete('doc');
      return next;
    });
  };

  const recentOpenedPdfs = useMemo(() => {
    return [...notes]
      .filter((n) => n.hasPdf && n.lastOpenedAt)
      .sort((a, b) => (b.lastOpenedAt || '').localeCompare(a.lastOpenedAt || ''))
      .slice(0, 4);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = notes.filter((n) => {
      if (subjectFilter !== 'all' && n.subjectId !== subjectFilter) return false;
      if (
        q &&
        !n.title.toLowerCase().includes(q) &&
        !(n.fileName || '').toLowerCase().includes(q) &&
        !(n.description || '').toLowerCase().includes(q) &&
        !n.content.toLowerCase().includes(q) &&
        !(n.tags || []).some((t) => t.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      const da = a.uploadedAt || '';
      const db = b.uploadedAt || '';
      return sortBy === 'oldest' ? da.localeCompare(db) : db.localeCompare(da);
    });
  }, [notes, subjectFilter, search, sortBy]);

  // Load PDF binary only when selectedNote.id changes
  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    async function fetchBinary() {
      if (!selectedNote?.hasPdf || !user) {
        setPdfBlob(null);
        setPdfBlobUrl(null);
        setPdfMissing(false);
        setPdfLoadError('');
        return;
      }

      setPdfLoading(true);
      setPdfMissing(false);
      setPdfLoadError('');
      setPdfTotalPages(Math.max(1, selectedNote.pageCount || 1));

      try {
        const blob = await loadPdfBinary(user.uid, selectedNote);
        if (!active) return;
        if (!blob) {
          setPdfBlob(null);
          setPdfBlobUrl(null);
          setPdfMissing(true);
          return;
        }
        createdUrl = URL.createObjectURL(blob);
        setPdfBlob(blob);
        setPdfBlobUrl(createdUrl);
      } catch (err) {
        if (!active) return;
        setPdfLoadError(err instanceof Error ? err.message : 'Unable to read PDF binary.');
        setPdfBlob(null);
        setPdfBlobUrl(null);
      } finally {
        if (active) setPdfLoading(false);
      }
    }

    void fetchBinary();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [selectedNote?.id, selectedNote?.hasPdf, selectedNote?.storagePath, user?.uid]);

  // Render PDF page onto canvas whenever blob, page, scale, or mode changes
  useEffect(() => {
    let active = true;
    async function drawPage() {
      if (!pdfBlob || viewerMode !== 'canvas' || !canvasRef.current) return;
      setPdfLoading(true);
      setPdfLoadError('');
      try {
        const { totalPages } = await renderPdfPageToCanvas(
          pdfBlob,
          pdfPage,
          canvasRef.current,
          pdfScale
        );
        if (active) {
          setPdfTotalPages(totalPages);
        }
      } catch (err) {
        if (active) {
          setPdfLoadError(
            err instanceof Error
              ? err.message
              : 'Canvas rendering failed. Switch to Browser PDF View to preview.'
          );
        }
      } finally {
        if (active) setPdfLoading(false);
      }
    }
    void drawPage();
    return () => {
      active = false;
    };
  }, [pdfBlob, pdfPage, pdfScale, viewerMode]);

  // Sync fullscreen status listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleSelectNote = (note: NoteRecord) => {
    setSelectedNoteId(note.id);
    setPdfPage(1);
    setPdfScale(1.2);
    if (note.hasPdf) {
      void markNoteOpened(note.id);
    }
  };

  const toggleFullscreen = async () => {
    const target = viewerContainerRef.current;
    if (!target) return;
    try {
      if (!document.fullscreenElement) {
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      addToast({ type: 'info', title: 'Fullscreen is restricted in this browser frame.' });
    }
  };

  const openCreateNote = () => {
    setEditingNote(null);
    setTitle('');
    setSubjectId(subjectFilter !== 'all' ? subjectFilter : subjects[0]?.id || '');
    setTagsInput('');
    setDescription('');
    setContent('');
    setNoteModalOpen(true);
  };

  const openEditNote = (note: NoteRecord) => {
    setEditingNote(note);
    setTitle(note.title);
    setSubjectId(note.subjectId || '');
    setTagsInput((note.tags || []).join(', '));
    setDescription(note.description || '');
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
        description,
        content,
      });
      addToast({ type: 'success', title: 'Note updated' });
    } else {
      const created = await createTextNote({ title, subjectId, tags, content });
      if (created) setSelectedNoteId(created.id);
      addToast({ type: 'success', title: 'Note saved' });
    }
    setNoteModalOpen(false);
  };

  const openUploadModal = () => {
    setPendingFile(null);
    setPdfTitle('');
    setPdfSubjectId(subjectFilter !== 'all' ? subjectFilter : subjects[0]?.id || '');
    setPdfDescription('');
    setPdfTagsInput('');
    setUploadError('');
    setUploadProgress(0);
    setUploadModalOpen(true);
  };

  const handleFileChosen = (file: File | null) => {
    setUploadError('');
    if (!file) {
      setPendingFile(null);
      return;
    }
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && file.type !== 'application/pdf') {
      setUploadError('Invalid file type. Only .pdf documents are accepted.');
      setPendingFile(null);
      return;
    }
    if (file.size === 0) {
      setUploadError('This PDF file is empty (0 bytes).');
      setPendingFile(null);
      return;
    }
    if (file.size > MAX_PDF_SIZE_BYTES) {
      setUploadError('File exceeds the 25 MB limit. Please upload a smaller PDF.');
      setPendingFile(null);
      return;
    }
    setPendingFile(file);
    if (!pdfTitle.trim()) {
      setPdfTitle(file.name.replace(/\.pdf$/i, ''));
    }
  };

  const handlePdfUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingPdf || !pendingFile) return;

    setUploadingPdf(true);
    setUploadError('');
    setUploadProgress(2);

    const tags = pdfTagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      const result = await uploadPdfNote(pendingFile, {
        subjectId: pdfSubjectId,
        title: pdfTitle,
        description: pdfDescription,
        tags,
        onProgress: (pct) => setUploadProgress(pct),
        registerCancel: (cancelFn) => {
          cancelUploadRef.current = cancelFn;
        },
      });

      addToast({
        type: 'success',
        title: 'PDF uploaded to library',
        description: result.cloudFallbackWarning
          ? 'Saved cleanly in browser IndexedDB (cloud sync unavailable until Firebase Storage is enabled).'
          : undefined,
      });
      setUploadModalOpen(false);
      setPendingFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setSelectedNoteId(result.note.id);
      setPdfPage(1);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF upload failed.';
      setUploadError(msg);
      addToast({ type: 'error', title: 'PDF upload stopped', description: msg });
    } finally {
      setUploadingPdf(false);
      cancelUploadRef.current = null;
    }
  };

  const handleCancelUpload = () => {
    cancelUploadRef.current?.();
    setUploadingPdf(false);
    setUploadProgress(0);
    setUploadError('Upload cancelled.');
  };

  const handleDownloadPdf = async (note: NoteRecord) => {
    if (!user) return;
    const blob = pdfBlob || (await loadPdfBinary(user.uid, note));
    if (!blob) {
      addToast({
        type: 'error',
        title: 'PDF file unavailable',
        description: 'This PDF was saved locally on another device without cloud storage.',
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
      subtitle="Upload study PDFs, read documents page-by-page with zoom and fullscreen, and organize subject notes."
      actions={
        <>
          <Button variant="secondary" onClick={openUploadModal}>
            <FileUp className="h-4 w-4" />
            Upload PDF
          </Button>
          <Button onClick={openCreateNote}>
            <Plus className="h-4 w-4" />
            New Note
          </Button>
        </>
      }
    >
      {/* Recently Opened PDFs */}
      {recentOpenedPdfs.length > 0 && (
        <div className="mb-5 rounded-xl border border-neutral-200 bg-white p-4">
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-400">
            Recently Opened PDFs
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {recentOpenedPdfs.map((pdf) => {
              const subj = pdf.subjectId ? subjectMap.get(pdf.subjectId) : undefined;
              return (
                <button
                  key={pdf.id}
                  type="button"
                  onClick={() => handleSelectNote(pdf)}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                    selectedNoteId === pdf.id
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-neutral-200 hover:bg-neutral-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-neutral-950">{pdf.title}</p>
                    <p className="truncate text-[11px] text-neutral-500">
                      {subj ? `${subj.name} · ` : ''}
                      {formatBytes(pdf.fileSize)}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-blue-600">Open</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Library Sidebar */}
        <div className="space-y-4 lg:col-span-4">
          <div className="space-y-2.5 rounded-xl border border-neutral-200 bg-white p-4">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles, filenames, tags..."
              className={INPUT_CLASS}
            />
            <div className="grid grid-cols-2 gap-2">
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
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'title')}
                className={INPUT_CLASS}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="title">Title A–Z</option>
              </select>
            </div>
          </div>

          {filteredNotes.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No notes or PDFs found"
              description="Upload a PDF textbook or create a subject note to populate your library."
              action={
                <Button onClick={openUploadModal}>
                  <FileUp className="h-4 w-4" />
                  Upload PDF
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
              {filteredNotes.map((note) => {
                const subj = note.subjectId ? subjectMap.get(note.subjectId) : undefined;
                const active = selectedNoteId === note.id;
                return (
                  <div
                    key={note.id}
                    className={`flex items-start justify-between gap-2 p-4 transition-colors ${
                      active ? 'bg-blue-50/60' : 'hover:bg-neutral-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectNote(note)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-neutral-950">{note.title}</p>
                        <span className="shrink-0 text-[11px] font-medium text-neutral-500 tabular-nums">
                          {note.hasPdf ? `${note.pageCount || 1}p PDF` : 'Note'}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-neutral-500">
                        {subj ? `${subj.name} · ` : ''}
                        {note.hasPdf ? `${formatBytes(note.fileSize)} · ` : ''}
                        {note.uploadedAt ? formatReadableDate(note.uploadedAt.slice(0, 10)) : 'Saved'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(note)}
                      aria-label={`Delete ${note.title}`}
                      className="rounded-md p-1.5 text-neutral-400 hover:bg-white hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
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
              description="Choose any PDF or note from your library, or upload a new PDF document."
              action={
                <Button onClick={openUploadModal}>
                  <FileUp className="h-4 w-4" />
                  Upload PDF Document
                </Button>
              }
            />
          ) : (
            <div
              ref={viewerContainerRef}
              className={`rounded-xl border border-neutral-200 bg-white p-6 ${
                isFullscreen ? 'overflow-y-auto' : ''
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 pb-4">
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-bold text-neutral-950">
                    {selectedNote.title}
                  </h2>
                  <p className="mt-1 text-xs text-neutral-500">
                    {selectedNote.subjectId && subjectMap.get(selectedNote.subjectId)?.name
                      ? `${subjectMap.get(selectedNote.subjectId)?.name} · `
                      : ''}
                    {selectedNote.hasPdf
                      ? `${selectedNote.fileName} · ${formatBytes(selectedNote.fileSize)} · ${
                          selectedNote.storageMode === 'firebase-storage'
                            ? 'Cloud + Browser'
                            : 'Browser IndexedDB'
                        }`
                      : 'Text Note'}
                  </p>
                  {selectedNote.description && (
                    <p className="mt-1 text-xs text-neutral-600">{selectedNote.description}</p>
                  )}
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
                  <Button variant="secondary" size="sm" onClick={() => openEditNote(selectedNote)}>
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
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedNoteId(null)}
                    aria-label="Close viewer"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {selectedNote.hasPdf && (
                <div className="mt-5">
                  {pdfMissing ? (
                    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <div>
                        <p className="font-semibold">PDF binary not present in this browser</p>
                        <p className="mt-1">
                          This file was saved locally in IndexedDB on another browser/device before
                          Firebase Storage sync was active. Re-upload the PDF here to view pages,
                          or read the extracted text below.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 sm:p-4">
                      {/* PDF Toolbar */}
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-neutral-700 tabular-nums">
                            Page {pdfPage} of {pdfTotalPages}
                          </span>
                          <div className="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setViewerMode('canvas')}
                              className={`rounded px-2 py-1 font-medium cursor-pointer ${
                                viewerMode === 'canvas'
                                  ? 'bg-blue-600 text-white'
                                  : 'text-neutral-600'
                              }`}
                            >
                              Page Canvas
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewerMode('native')}
                              className={`rounded px-2 py-1 font-medium cursor-pointer ${
                                viewerMode === 'native'
                                  ? 'bg-blue-600 text-white'
                                  : 'text-neutral-600'
                              }`}
                            >
                              Browser PDF
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {viewerMode === 'canvas' && (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={pdfScale <= 0.6}
                                onClick={() =>
                                  setPdfScale((s) => Math.max(0.6, Number((s - 0.2).toFixed(1))))
                                }
                                title="Zoom out"
                              >
                                <ZoomOut className="h-3.5 w-3.5" />
                              </Button>
                              <span className="px-1.5 text-xs font-mono tabular-nums text-neutral-700">
                                {Math.round(pdfScale * 100)}%
                              </span>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={pdfScale >= 2.4}
                                onClick={() =>
                                  setPdfScale((s) => Math.min(2.4, Number((s + 0.2).toFixed(1))))
                                }
                                title="Zoom in"
                              >
                                <ZoomIn className="h-3.5 w-3.5" />
                              </Button>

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
                            </>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={toggleFullscreen}
                            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                          >
                            {isFullscreen ? (
                              <Minimize2 className="h-3.5 w-3.5" />
                            ) : (
                              <Maximize2 className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        </div>
                      </div>

                      {pdfLoadError && (
                        <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                          {pdfLoadError}
                        </div>
                      )}

                      {viewerMode === 'canvas' ? (
                        <div className="relative flex min-h-72 justify-center overflow-x-auto rounded-lg border border-neutral-200 bg-white p-2">
                          {pdfLoading && (
                            <span className="absolute right-3 top-3 rounded bg-white/90 px-2 py-1 text-[11px] font-medium text-neutral-500 border border-neutral-200">
                              Rendering page...
                            </span>
                          )}
                          <canvas ref={canvasRef} className="max-w-full" />
                        </div>
                      ) : pdfBlobUrl ? (
                        <iframe
                          src={pdfBlobUrl}
                          title={selectedNote.fileName || selectedNote.title}
                          className="h-[70vh] w-full rounded-lg border border-neutral-200 bg-white"
                        />
                      ) : (
                        <p className="py-10 text-center text-xs text-neutral-500">
                          Preparing browser PDF preview...
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  {selectedNote.hasPdf ? 'Extracted Text & Study Notes' : 'Note Content'}
                </h3>
                <div className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">
                  {selectedNote.content ||
                    'No selectable text was found in this PDF (for example, a scanned document). The PDF pages above are fully viewable.'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Upload PDF Modal */}
      <Modal
        open={uploadModalOpen}
        onClose={() => {
          if (!uploadingPdf) setUploadModalOpen(false);
        }}
        title="Upload PDF Document"
      >
        <form onSubmit={handlePdfUploadSubmit} className="space-y-4">
          <div>
            <label className={LABEL_CLASS}>Select PDF File (max 25 MB) *</label>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              disabled={uploadingPdf}
              onChange={(e) => handleFileChosen(e.target.files?.[0] || null)}
              className="block w-full rounded-lg border border-neutral-200 bg-white p-2 text-xs text-neutral-700 file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-blue-700 hover:file:bg-blue-100"
            />
            {pendingFile && (
              <p className="mt-1.5 text-xs text-neutral-600 tabular-nums">
                Selected: {pendingFile.name} ({formatBytes(pendingFile.size)})
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Document Title</label>
              <input
                type="text"
                value={pdfTitle}
                disabled={uploadingPdf}
                onChange={(e) => setPdfTitle(e.target.value)}
                placeholder="Defaults to filename"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Subject</label>
              <select
                value={pdfSubjectId}
                disabled={uploadingPdf}
                onChange={(e) => setPdfSubjectId(e.target.value)}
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
            <label className={LABEL_CLASS}>Description (optional)</label>
            <input
              type="text"
              value={pdfDescription}
              disabled={uploadingPdf}
              onChange={(e) => setPdfDescription(e.target.value)}
              placeholder="e.g., Unit 3 lecture slides & solved examples"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Tags (comma-separated)</label>
            <input
              type="text"
              value={pdfTagsInput}
              disabled={uploadingPdf}
              onChange={(e) => setPdfTagsInput(e.target.value)}
              placeholder="slides, midterm, formulas"
              className={INPUT_CLASS}
            />
          </div>

          {uploadingPdf && (
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-neutral-700">
                <span>Uploading and indexing PDF...</span>
                <span className="font-mono tabular-nums">{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {uploadError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {uploadError}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            {uploadingPdf ? (
              <Button type="button" variant="danger" onClick={handleCancelUpload}>
                Cancel Upload
              </Button>
            ) : (
              <Button type="button" variant="secondary" onClick={() => setUploadModalOpen(false)}>
                Close
              </Button>
            )}
            <Button type="submit" disabled={!pendingFile || uploadingPdf}>
              {uploadingPdf ? 'Uploading...' : 'Upload & Open PDF'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create / Edit Note Modal */}
      <Modal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        title={editingNote ? 'Edit Note / Metadata' : 'Create Study Note'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveNote} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Title *</label>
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Description (optional)</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary of this document"
                className={INPUT_CLASS}
              />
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
          </div>

          <div>
            <label className={LABEL_CLASS}>Notes / Extracted Content</label>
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
            <Button type="submit">{editingNote ? 'Save Changes' : 'Create Note'}</Button>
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
        title="Delete Document"
        message={`Permanently delete "${deleteTarget?.title}"${
          deleteTarget?.hasPdf ? ' and its uploaded PDF binary' : ''
        }?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const targetId = deleteTarget.id;
          await deleteNote(targetId);
          if (selectedNoteId === targetId) setSelectedNoteId(null);
          addToast({ type: 'info', title: 'Document deleted' });
        }}
      />
    </AppShell>
  );
}
