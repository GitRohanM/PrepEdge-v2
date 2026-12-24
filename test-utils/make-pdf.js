import { deflateSync } from 'node:zlib';

/** One line of text in a page of makePdf. */
export const line = (text, y = 700) => `BT /F1 12 Tf 50 ${y} Td (${text}) Tj ET\n`;

/** A small real PDF. Each page is a string of PDF drawing commands. */
export function makePdf(pages) {
  const stream = body => { const data = deflateSync(Buffer.from(body, 'latin1')); return Buffer.concat([Buffer.from(`<< /Length ${data.length} /Filter /FlateDecode >>\nstream\n`), data, Buffer.from('\nendstream')]); };
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...pages.flatMap((body, i) => [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, stream(body)]),
  ];
  const parts = [Buffer.from('%PDF-1.4\n')];
  const size = () => parts.reduce((sum, part) => sum + part.length, 0);
  const at = objects.map((object, i) => { const start = size(); parts.push(Buffer.from(`${i + 1} 0 obj\n`), Buffer.from(object), Buffer.from('\nendobj\n')); return start; });
  const table = size();
  parts.push(Buffer.from(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map(start => String(start).padStart(10, '0') + ' 00000 n \n').join('')}trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF`));
  return Buffer.concat(parts);
}
