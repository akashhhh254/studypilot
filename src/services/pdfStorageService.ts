import { deleteObject, getBlob, ref, uploadBytesResumable, type UploadTask } from 'firebase/storage';
import { deletePdfBlob, getPdfBlob, savePdfBlob } from '../db/pdfBlobStore';
import { FIREBASE_STORAGE_BUCKET, storage } from '../firebase';
import type { NoteRecord } from '../types/models';

export interface PdfPersistHandle {
  cancel: () => void;
  promise: Promise<{
    storageMode: 'indexeddb' | 'firebase-storage';
    storagePath: string;
    cloudError?: string;
  }>;
}

export function startPdfBinaryPersist(
  userId: string,
  noteId: string,
  file: File,
  onProgress?: (percent: number) => void
): PdfPersistHandle {
  let uploadTask: UploadTask | null = null;
  let cancelled = false;

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'document.pdf';
  const storagePath = `users/${userId}/pdfs/${noteId}/${safeName}`;

  const promise = (async () => {
    onProgress?.(10);
    // Always store locally in IndexedDB first for instant viewing & offline resilience
    await savePdfBlob(userId, noteId, file);
    if (cancelled) {
      await deletePdfBlob(userId, noteId).catch(() => {});
      throw new Error('Upload cancelled.');
    }
    onProgress?.(35);

    if (!FIREBASE_STORAGE_BUCKET) {
      onProgress?.(100);
      return { storageMode: 'indexeddb' as const, storagePath: '' };
    }

    try {
      const storageRef = ref(storage, storagePath);
      uploadTask = uploadBytesResumable(storageRef, file, {
        contentType: 'application/pdf',
      });

      await new Promise<void>((resolve, reject) => {
        uploadTask!.on(
          'state_changed',
          (snapshot) => {
            if (snapshot.totalBytes > 0) {
              const cloudPct = (snapshot.bytesTransferred / snapshot.totalBytes) * 65;
              onProgress?.(Math.min(99, Math.round(35 + cloudPct)));
            }
          },
          (err) => reject(err),
          () => resolve()
        );
      });

      onProgress?.(100);
      return { storageMode: 'firebase-storage' as const, storagePath };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (cancelled || code === 'storage/canceled') {
        await deletePdfBlob(userId, noteId).catch(() => {});
        throw new Error('Upload cancelled.');
      }
      // Graceful fallback to IndexedDB if Firebase Storage bucket/rules are not yet enabled in console
      console.warn('Firebase Storage upload unavailable, keeping IndexedDB persistence:', err);
      onProgress?.(100);
      return {
        storageMode: 'indexeddb' as const,
        storagePath: '',
        cloudError:
          err instanceof Error
            ? err.message
            : 'Cloud storage unavailable; saved reliably in browser IndexedDB.',
      };
    }
  })();

  return {
    cancel: () => {
      cancelled = true;
      uploadTask?.cancel();
    },
    promise,
  };
}

export async function loadPdfBinary(userId: string, note: NoteRecord): Promise<Blob | null> {
  // 1. Check fast local IndexedDB cache first
  const localBlob = await getPdfBlob(userId, note.id).catch(() => null);
  if (localBlob && localBlob.size > 0) {
    return localBlob;
  }

  // 2. Fetch from Firebase Storage if stored in cloud
  if (note.storageMode === 'firebase-storage' && note.storagePath) {
    try {
      const storageRef = ref(storage, note.storagePath);
      const cloudBlob = await getBlob(storageRef);
      if (cloudBlob && cloudBlob.size > 0) {
        await savePdfBlob(userId, note.id, cloudBlob).catch(() => {});
        return cloudBlob;
      }
    } catch (err) {
      console.warn('Could not retrieve PDF from Firebase Storage:', err);
    }
  }

  return null;
}

export async function deletePdfBinary(userId: string, note: NoteRecord): Promise<void> {
  await deletePdfBlob(userId, note.id).catch(() => {});
  if (note.storageMode === 'firebase-storage' && note.storagePath) {
    await deleteObject(ref(storage, note.storagePath)).catch(() => {});
  }
}
