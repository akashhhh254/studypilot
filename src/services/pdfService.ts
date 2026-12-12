import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB limit

export interface ParsedPdfResult {
  pageCount: number;
  extractedText: string;
}

export async function validateAndParsePdf(file: File): Promise<ParsedPdfResult> {
  if (!file) {
    throw new Error('No file was provided.');
  }

  const isPdfExtension = file.name.toLowerCase().endsWith('.pdf');
  const isPdfMime = file.type === 'application/pdf' || file.type === '';
  if (!isPdfExtension && file.type !== 'application/pdf') {
    throw new Error('Unsupported file format. Please upload a valid .pdf document.');
  }
  if (!isPdfMime && !isPdfExtension) {
    throw new Error('Unsupported file format. Only PDF documents are allowed.');
  }

  if (file.size === 0) {
    throw new Error('The uploaded PDF file is empty (0 bytes).');
  }

  if (file.size > MAX_PDF_SIZE_BYTES) {
    throw new Error('PDF file exceeds the 25 MB limit. Please compress or split the document.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const headerBytes = new Uint8Array(arrayBuffer.slice(0, 5));
  const header = String.fromCharCode(...headerBytes);
  if (header !== '%PDF-') {
    throw new Error('Invalid PDF structure. The file does not start with a valid %PDF- header.');
  }

  try {
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    const pageCount = Math.max(1, pdf.numPages);

    const maxPagesToExtract = Math.min(pageCount, 20);
    const chunks: string[] = [];

    for (let i = 1; i <= maxPagesToExtract; i++) {
      try {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (pageText) {
          chunks.push(pageText);
        }
      } catch {
        // Skip single-page text extraction issues gracefully
      }
    }

    await loadingTask.destroy();

    return {
      pageCount,
      extractedText: chunks.join('\n\n').slice(0, 19500),
    };
  } catch (err) {
    console.warn('PDF.js text extraction warning (keeping valid PDF binary):', err);
    return {
      pageCount: 1,
      extractedText: '',
    };
  }
}

export async function renderPdfPageToCanvas(
  blob: Blob,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale = 1.25
): Promise<{ totalPages: number }> {
  const arrayBuffer = await blob.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  try {
    const clampedPage = Math.min(Math.max(1, pageNumber), pdf.numPages);
    const page = await pdf.getPage(clampedPage);
    const viewport = page.getViewport({ scale });

    const outputScale = window.devicePixelRatio || 1;
    canvas.width = Math.floor(viewport.width * outputScale);
    canvas.height = Math.floor(viewport.height * outputScale);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D context unavailable.');
    }

    const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;
    await page.render({
      canvasContext: context,
      transform,
      viewport,
      canvas,
    }).promise;

    return { totalPages: pdf.numPages };
  } finally {
    await loadingTask.destroy();
  }
}
