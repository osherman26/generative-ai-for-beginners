// Change this to your server's IP when running on a physical device.
// For emulators: Android uses 10.0.2.2, iOS simulator uses localhost.
const BASE_URL = 'http://localhost:8000';

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
}

export const api = {
  listDatasets: (params = {}) => {
    const qs = new URLSearchParams({ page: 1, page_size: 20, sort_by: 'rating', order: 'desc', ...params });
    return request(`/api/datasets?${qs}`);
  },

  getDataset: (id) => request(`/api/datasets/${id}`),

  getCategories: () => request('/api/categories'),

  search: (body) =>
    request('/api/search', { method: 'POST', body: JSON.stringify(body) }),

  getSummary: (id, use_case) =>
    request(`/api/datasets/${id}/summary`, {
      method: 'POST',
      body: JSON.stringify({ use_case }),
    }),

  recommend: (query) =>
    request('/api/recommend', {
      method: 'POST',
      body: JSON.stringify({ query, top_k: 5 }),
    }),
};

// Formatters shared across screens
export const fmt = {
  price: (n) => `$${n.toLocaleString()}`,
  size: (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)} TB` : `${n} GB`),
  num: (n) =>
    n >= 1_000_000
      ? `${(n / 1_000_000).toFixed(1)}M`
      : n >= 1_000
      ? `${(n / 1_000).toFixed(0)}K`
      : String(n),
  date: (s) =>
    new Date(s).toLocaleDateString('en-US', { year: 'numeric', month: 'short' }),
};
