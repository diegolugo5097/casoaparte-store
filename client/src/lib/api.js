const TOKEN_KEY = 'casoaparte_admin_token';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setToken = token => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* almacenamiento no disponible */
  }
};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let payload = body;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const response = await fetch(`/api${path}`, { method, headers, body: payload });

  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && auth) {
      setToken(null);
      window.dispatchEvent(new Event('casoaparte:logout'));
    }
    throw new ApiError(response.status, data.error || 'Ocurrió un error inesperado.');
  }

  return data;
}

export async function uploadImages(files, { maxSize, lossless } = {}) {
  const form = new FormData();
  [...files].forEach(file => form.append('files', file));
  const params = new URLSearchParams();
  if (maxSize) params.set('maxSize', maxSize);
  if (lossless) params.set('lossless', '1');
  const query = params.toString() ? `?${params}` : '';
  const { ids } = await api(`/admin/upload${query}`, { method: 'POST', body: form });
  return ids;
}
