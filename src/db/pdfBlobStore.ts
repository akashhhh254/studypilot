const PDF_DB_NAME = 'studypilot_pdf_blobs_v1';
const PDF_DB_VERSION = 1;
const STORE_NAME = 'pdfBlobs';

interface PdfBlobRecord {
  key: string; // `${userId}:${noteId}`
  blob: Blob;
  updatedAt: string;
}

let pdfDbPromise: Promise<IDBDatabase> | null = null;

function openPdfDb(): Promise<IDBDatabase> {
  if (pdfDbPromise) return pdfDbPromise;
  pdfDbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const req = indexedDB.open(PDF_DB_NAME, PDF_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      pdfDbPromise = null;
      reject(req.error ?? new Error('Failed opening IndexedDB PDF store.'));
    };
  });
  return pdfDbPromise;
}

export async function savePdfBlob(userId: string, noteId: string, blob: Blob): Promise<void> {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const record: PdfBlobRecord = {
      key: `${userId}:${noteId}`,
      blob,
      updatedAt: new Date().toISOString(),
    };
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed storing PDF binary in IndexedDB.'));
  });
}

export async function getPdfBlob(userId: string, noteId: string): Promise<Blob | null> {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(`${userId}:${noteId}`);
    req.onsuccess = () => {
      const res = req.result as PdfBlobRecord | undefined;
      resolve(res?.blob ?? null);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed reading PDF binary from IndexedDB.'));
  });
}

export async function deletePdfBlob(userId: string, noteId: string): Promise<void> {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(`${userId}:${noteId}`);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed deleting PDF binary from IndexedDB.'));
  });
}
