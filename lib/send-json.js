import { fetchWithSession } from '@/lib/fetch-with-session';

/** Sends JSON from the browser. Throws an Error whose message is safe to show. Its `data` is the server's whole reply. */
export async function sendJson(url, method, body) {
  let data;
  try {
    const response = await fetchWithSession(url, {
      method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    data = await response.json();
  } catch {
    throw new Error('We couldn’t reach PrepEdge. Check your internet and try again.');
  }
  if (!data.success) throw Object.assign(new Error(data.message || 'Something went wrong. Please try again.'), { data });
  return data;
}
