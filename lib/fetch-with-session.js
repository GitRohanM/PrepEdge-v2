let renewing = null;

// Several requests can fail at the same moment. They all wait for one renewal.
function renewLogin() {
  renewing ||= fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
    .then(response => response.ok, () => false)
    .finally(() => { renewing = null; });
  return renewing;
}

/**
 * fetch() for signed-in pages. If the login has run out, it renews it and sends the
 * request once more. The server refuses such a request before doing anything, so
 * sending it again cannot repeat a payment or an answer.
 */
export async function fetchWithSession(url, options) {
  const response = await fetch(url, options);
  if (response.status !== 401 || !await renewLogin()) return response;
  return fetch(url, options);
}
