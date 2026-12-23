const text = (bytes, start, end) => String.fromCharCode(...bytes.slice(start, end));

/**
 * The kind of recording, read from the first 12 bytes of the file itself. The name and type
 * that a browser sends can say anything. Null means it is not a format we can turn into text.
 */
export function audioFormat(bytes) {
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return 'webm'; // Chrome, Edge, Firefox
  if (text(bytes, 4, 8) === 'ftyp') return 'mp4'; // Safari
  if (text(bytes, 0, 4) === 'OggS') return 'ogg';
  if (text(bytes, 0, 4) === 'fLaC') return 'flac';
  if (text(bytes, 0, 4) === 'RIFF' && text(bytes, 8, 12) === 'WAVE') return 'wav';
  if (text(bytes, 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 0x06) !== 0)) return 'mp3';
  return null;
}
