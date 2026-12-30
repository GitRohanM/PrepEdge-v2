const PAGES = 10;       // a resume is never longer
const LETTERS = 60_000; // far more than ten full pages
const TIME = 8000;      // milliseconds

/**
 * The text of a PDF's first pages. A small file can unpack into an enormous one, so the text is read piece by piece
 * and reading stops at a limit. Throws when the file is damaged, protected by a password or too slow to read.
 */
export async function pdfText(bytes) {
  const { getDocumentProxy } = await import('unpdf');
  const until = Date.now() + TIME;
  const pdf = await getDocumentProxy(new Uint8Array(bytes), { isEvalSupported: false, verbosity: 0 });
  try {
    let text = '';
    for (let number = 1; number <= Math.min(pdf.numPages, PAGES) && text.length < LETTERS; number++) {
      const pieces = (await pdf.getPage(number)).streamTextContent().getReader();
      try {
        for (let piece = await pieces.read(); !piece.done && text.length < LETTERS; piece = await pieces.read()) {
          if (Date.now() > until) throw new Error('This PDF takes too long to read');
          for (const { str = '', hasEOL } of piece.value.items) text += str + (hasEOL ? '\n' : '');
        }
      } finally {
        pieces.cancel(new Error('Enough was read')).catch(() => {}); // otherwise the clean-up below waits for the rest of the page
      }
      text += '\n';
    }
    return text.slice(0, LETTERS);
  } finally {
    await pdf.loadingTask.destroy();
  }
}
