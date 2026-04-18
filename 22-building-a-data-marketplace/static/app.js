/* ── State ──────────────────────────────────────────────────────────── */
const state = {
  datasets: [],
  total: 0,
  page: 1,
  pageSize: 12,
  query: '',
  category: null,
  maxPrice: 600,
  sortBy: 'rating',
  isSemanticSearch: false,
};

/* ── DOM refs ───────────────────────────────────────────────────────── */
const searchInput    = document.getElementById('search-input');
const searchBtn      = document.getElementById('search-btn');
const semanticToggle = document.getElementById('semantic-toggle');
const searchModeBadge = document.getElementById('search-mode-badge');
const categoryList   = document.getElementById('category-list');
const priceRange     = document.getElementById('price-range');
const priceDisplay   = document.getElementById('price-display');
const sortSelect     = document.getElementById('sort-select');
const applyFilters   = document.getElementById('apply-filters');
const datasetGrid    = document.getElementById('dataset-grid');
const resultsCount   = document.getElementById('results-count');
const searchBadge    = document.getElementById('search-badge');
const pagination     = document.getElementById('pagination');
const modalOverlay   = document.getElementById('modal-overlay');
const modalContent   = document.getElementById('modal-content');
const modalClose     = document.getElementById('modal-close');
const loading        = document.getElementById('loading');
const recommendBanner = document.getElementById('recommend-banner');
const recommendText  = document.getElementById('recommend-text');
const dismissRecommend = document.getElementById('dismiss-recommend');

/* ── Helpers ────────────────────────────────────────────────────────── */
const fmt = {
  price: n => `$${n.toLocaleString()}`,
  size:  n => n >= 1000 ? `${(n/1000).toFixed(1)} TB` : `${n} GB`,
  num:   n => n >= 1_000_000 ? `${(n/1_000_000).toFixed(1)}M` : n >= 1_000 ? `${(n/1_000).toFixed(0)}K` : n,
  date:  s => new Date(s).toLocaleDateString('en-US', { year: 'numeric', month: 'short' }),
};

function setLoading(on) { loading.style.display = on ? 'flex' : 'none'; }

function showToast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

/* ── API calls ──────────────────────────────────────────────────────── */
async function api(path, options = {}) {
  const resp = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ detail: resp.statusText }));
    throw new Error(err.detail || 'Request failed');
  }
  return resp.json();
}

async function fetchCategories() {
  const cats = await api('/api/categories');
  categoryList.innerHTML = '';

  const allLi = document.createElement('li');
  allLi.innerHTML = '<span>All Categories</span>';
  allLi.className = state.category === null ? 'active' : '';
  allLi.addEventListener('click', () => { state.category = null; state.page = 1; loadDatasets(); updateCategoryUI(); });
  categoryList.appendChild(allLi);

  for (const { name, count } of cats) {
    const li = document.createElement('li');
    li.dataset.cat = name;
    li.innerHTML = `<span>${name}</span><span class="count">${count}</span>`;
    li.className = state.category === name ? 'active' : '';
    li.addEventListener('click', () => {
      state.category = name;
      state.page = 1;
      loadDatasets();
      updateCategoryUI();
    });
    categoryList.appendChild(li);
  }
}

function updateCategoryUI() {
  categoryList.querySelectorAll('li').forEach(li => {
    li.className = li.dataset.cat === state.category || (!li.dataset.cat && state.category === null) ? 'active' : '';
  });
}

async function loadDatasets() {
  setLoading(true);
  try {
    const params = new URLSearchParams({
      page: state.page,
      page_size: state.pageSize,
      sort_by: state.sortBy,
      order: 'desc',
    });
    if (state.category)  params.set('category', state.category);
    if (state.maxPrice < 600) params.set('max_price', state.maxPrice);

    const data = await api(`/api/datasets?${params}`);
    state.datasets = data.datasets;
    state.total = data.total;
    state.isSemanticSearch = false;

    renderGrid(state.datasets);
    renderPagination(state.total, state.page, state.pageSize);
    resultsCount.textContent = `${state.total.toLocaleString()} datasets`;
    searchBadge.style.display = 'none';
  } catch (e) {
    showToast(e.message, 'error');
  } finally {
    setLoading(false);
  }
}

async function doSearch() {
  const query = searchInput.value.trim();
  if (!query) { loadDatasets(); return; }

  state.query = query;
  state.page = 1;
  setLoading(true);

  try {
    const body = { query, top_k: 20 };
    if (state.category) body.category = state.category;
    if (state.maxPrice < 600) body.max_price = state.maxPrice;

    const data = await api('/api/search', { method: 'POST', body: JSON.stringify(body) });
    state.datasets = data.results;
    state.total = data.results.length;
    state.isSemanticSearch = data.semantic;

    renderGrid(state.datasets);
    pagination.innerHTML = '';
    resultsCount.textContent = `${state.total} results for "${query}"`;
    searchBadge.textContent = data.semantic ? 'AI Semantic' : 'Keyword';
    searchBadge.className = `badge ${data.semantic ? 'badge-ai' : 'badge-keyword'}`;
    searchBadge.style.display = 'inline-block';

    // Auto-fetch AI recommendation for meaningful queries
    if (data.semantic && data.results.length > 0) {
      fetchRecommendation(query);
    }
  } catch (e) {
    showToast(e.message, 'error');
  } finally {
    setLoading(false);
  }
}

async function fetchRecommendation(query) {
  try {
    const data = await api('/api/recommend', {
      method: 'POST',
      body: JSON.stringify({ query, top_k: 5 }),
    });
    recommendText.textContent = data.recommendation;
    recommendBanner.style.display = 'block';
  } catch {
    /* recommendation is optional — silently ignore errors */
  }
}

/* ── Render ─────────────────────────────────────────────────────────── */
function renderGrid(datasets) {
  if (!datasets.length) {
    datasetGrid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🔍</div>
        <h3>No datasets found</h3>
        <p>Try a different search or adjust your filters.</p>
      </div>`;
    return;
  }

  datasetGrid.innerHTML = datasets.map(d => `
    <div class="dataset-card" data-id="${d.id}">
      <div>
        <div class="card-category">${d.category}</div>
        <div class="card-header">
          <div class="card-title">${d.name}</div>
          ${d.score != null ? `<span class="score-chip">${(d.score * 100).toFixed(0)}%</span>` : ''}
        </div>
        <p class="card-desc">${d.description}</p>
      </div>
      <div class="card-tags">
        ${d.tags.slice(0, 4).map(t => `<span class="tag">${t}</span>`).join('')}
        ${d.tags.length > 4 ? `<span class="tag">+${d.tags.length - 4}</span>` : ''}
      </div>
      <div class="card-footer">
        <span class="stat">${fmt.size(d.size_gb)}</span>
        <span class="stat-sep">·</span>
        <span class="stat">${fmt.num(d.records)} records</span>
        <span class="stat-sep">·</span>
        <span class="stat">${d.format.join(', ')}</span>
        ${d.sample_available ? '<span class="badge badge-sample">Sample</span>' : ''}
      </div>
      <div class="card-meta">
        <div class="card-price">${fmt.price(d.price_per_month)}<span>/mo</span></div>
        <div class="card-rating"><span class="star">★</span>${d.rating} <span style="color:var(--muted);font-size:.75rem">(${fmt.num(d.downloads)})</span></div>
      </div>
    </div>
  `).join('');

  datasetGrid.querySelectorAll('.dataset-card').forEach(card => {
    card.addEventListener('click', () => openModal(card.dataset.id));
  });
}

function renderPagination(total, page, pageSize) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) { pagination.innerHTML = ''; return; }

  const html = [];
  if (page > 1) html.push(`<button class="page-btn" data-page="${page - 1}">← Prev</button>`);
  for (let p = Math.max(1, page - 2); p <= Math.min(pages, page + 2); p++) {
    html.push(`<button class="page-btn ${p === page ? 'active' : ''}" data-page="${p}">${p}</button>`);
  }
  if (page < pages) html.push(`<button class="page-btn" data-page="${page + 1}">Next →</button>`);
  pagination.innerHTML = html.join('');

  pagination.querySelectorAll('.page-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.page = parseInt(btn.dataset.page);
      loadDatasets();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

/* ── Modal ──────────────────────────────────────────────────────────── */
async function openModal(id) {
  setLoading(true);
  try {
    const d = await api(`/api/datasets/${id}`);
    modalContent.innerHTML = `
      <div class="modal-body">
        <div class="modal-category">${d.category}</div>
        <h2 class="modal-title">${d.name}</h2>
        <p class="modal-desc">${d.description}</p>

        <div class="modal-stats">
          <div class="stat-box">
            <div class="stat-label">Price</div>
            <div class="stat-value">${fmt.price(d.price_per_month)}<span style="font-size:.75rem;color:var(--muted)">/mo</span></div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Size</div>
            <div class="stat-value">${fmt.size(d.size_gb)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Records</div>
            <div class="stat-value">${fmt.num(d.records)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Rating</div>
            <div class="stat-value">★ ${d.rating}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Downloads</div>
            <div class="stat-value">${fmt.num(d.downloads)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Updated</div>
            <div class="stat-value">${fmt.date(d.last_updated)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">License</div>
            <div class="stat-value">${d.license}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Formats</div>
            <div class="stat-value" style="font-size:.85rem">${d.format.join(', ')}</div>
          </div>
        </div>

        <div class="modal-tags">
          ${d.tags.map(t => `<span class="tag">${t}</span>`).join('')}
        </div>

        <hr class="modal-divider" />

        <div class="ai-summary-section">
          <h3>🤖 AI Use-Case Analysis</h3>
          <div class="ai-summary-input">
            <input id="use-case-input" type="text" placeholder='Describe your use case, e.g. "fraud detection model"' />
            <button class="btn-outline" id="get-summary-btn">Analyze</button>
          </div>
          <div class="ai-summary-box" id="summary-box">
            Enter your use case above to get a tailored AI analysis of this dataset.
          </div>
        </div>

        <hr class="modal-divider" />

        <div class="modal-footer">
          <button class="btn-purchase" id="access-btn">
            ${d.sample_available ? 'Access Sample' : 'Request Access'} — ${fmt.price(d.price_per_month)}/mo
          </button>
          ${d.sample_available ? `<button class="btn-outline" id="sample-btn">Free Sample</button>` : ''}
        </div>
      </div>
    `;

    modalOverlay.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    document.getElementById('get-summary-btn').addEventListener('click', () => getSummary(d.id));
    document.getElementById('use-case-input').addEventListener('keydown', e => {
      if (e.key === 'Enter') getSummary(d.id);
    });
    document.getElementById('access-btn').addEventListener('click', () => {
      showToast(`Access request sent for "${d.name}"!`, 'success');
    });
    if (d.sample_available) {
      document.getElementById('sample-btn').addEventListener('click', () => {
        showToast(`Sample download started for "${d.name}"`, 'success');
      });
    }
  } catch (e) {
    showToast(e.message, 'error');
  } finally {
    setLoading(false);
  }
}

async function getSummary(datasetId) {
  const useCase = document.getElementById('use-case-input').value.trim();
  if (!useCase) { showToast('Please describe your use case first.'); return; }

  const box = document.getElementById('summary-box');
  box.textContent = 'Generating AI analysis…';
  document.getElementById('get-summary-btn').disabled = true;

  try {
    const data = await api(`/api/datasets/${datasetId}/summary`, {
      method: 'POST',
      body: JSON.stringify({ use_case: useCase }),
    });
    box.textContent = data.summary;
  } catch (e) {
    box.textContent = `Error: ${e.message}`;
  } finally {
    document.getElementById('get-summary-btn').disabled = false;
  }
}

function closeModal() {
  modalOverlay.style.display = 'none';
  document.body.style.overflow = '';
}

/* ── Events ─────────────────────────────────────────────────────────── */
searchBtn.addEventListener('click', doSearch);
searchInput.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });

semanticToggle.addEventListener('change', () => {
  searchModeBadge.textContent = semanticToggle.checked ? 'AI' : 'Keyword';
  searchModeBadge.className = `badge ${semanticToggle.checked ? 'badge-ai' : 'badge-keyword'}`;
});

priceRange.addEventListener('input', () => {
  priceDisplay.textContent = priceRange.value === '600' ? '600+' : priceRange.value;
  state.maxPrice = parseInt(priceRange.value);
});

applyFilters.addEventListener('click', () => {
  state.sortBy = sortSelect.value;
  state.page = 1;
  if (state.query) doSearch(); else loadDatasets();
});

modalClose.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

dismissRecommend.addEventListener('click', () => { recommendBanner.style.display = 'none'; });

/* ── Init ───────────────────────────────────────────────────────────── */
fetchCategories();
loadDatasets();
