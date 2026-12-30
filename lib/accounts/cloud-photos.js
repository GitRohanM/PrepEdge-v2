import { createHash } from 'crypto';
import { logError } from '../logger';
import { User } from '../models';

const FOLDER = process.env.CLOUDINARY_FOLDER || 'prepedge/profile-photos';

function account() {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

async function send({ cloudName, apiKey, apiSecret }, action, fields, file) {
  const signed = { ...fields, timestamp: Math.floor(Date.now() / 1000) };
  const text = Object.keys(signed).sort().map(name => `${name}=${signed[name]}`).join('&');
  const form = new FormData();
  if (file) form.append('file', file);
  for (const [name, value] of Object.entries(signed)) form.append(name, String(value));
  form.append('api_key', apiKey);
  form.append('signature', createHash('sha1').update(text + apiSecret).digest('hex'));

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/${action}`, { method: 'POST', body: form });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || 'Cloudinary refused the request');
  return data;
}

/** Saves a photo and returns its address, or '' when Cloudinary isn't set up. */
export async function uploadPhoto(file) {
  const cloud = account();
  if (!cloud) return '';
  const data = await send(cloud, 'upload', { folder: FOLDER }, file);
  return data.secure_url || data.url || '';
}

/** Cloudinary's name for one of our own photos. Anything else, such as a photo from Google, gives null. */
function photoName(url, cloudName) {
  const start = `https://res.cloudinary.com/${cloudName}/image/upload/`;
  if (typeof url !== 'string' || !url.startsWith(start)) return null;
  const name = url.slice(start.length).replace(/^v\d+\//, '').replace(/\.\w+$/, '');
  return name.startsWith(FOLDER + '/') && /^[\w/-]+$/.test(name) ? name : null;
}

/** Deletes a photo that somebody replaced or removed. Call it after the change is saved. It never throws. */
export async function deletePhoto(url) {
  try {
    const cloud = account();
    const name = cloud && photoName(url, cloud.cloudName);
    // Older accounts could enter any address, so a photo that somebody still shows is kept.
    if (!name || await User.exists({ profilePhoto: { $regex: `/${name}\\.` } })) return;
    await send(cloud, 'destroy', { public_id: name, invalidate: true });
  } catch (err) {
    logError('users.old_photo_delete_failed', { message: err.message });
  }
}
