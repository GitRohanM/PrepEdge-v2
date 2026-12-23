// The one set of rules for profile photos, for the picker and the server.
const MAX_MB = 2;

// The file name comes from the visitor, so the extension is chosen from this list instead.
export const PHOTO_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
export const PHOTO_HELP = `JPG, PNG or WebP, up to ${MAX_MB} MB`;

/** What is wrong with a chosen file, or null. */
export function photoProblem(file) {
  if (!Object.hasOwn(PHOTO_TYPES, file.type)) return 'Choose a JPG, PNG or WebP image.';
  if (file.size > MAX_MB * 1024 * 1024) return `Choose an image smaller than ${MAX_MB} MB.`;
  return null;
}
