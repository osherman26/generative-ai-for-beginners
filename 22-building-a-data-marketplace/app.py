"""
Data Marketplace — FastAPI backend with AI-powered semantic search.

Requires: pip install -r requirements.txt
Run:      uvicorn app:app --reload
"""

import json
import math
import os
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from openai import OpenAI
from pydantic import BaseModel

# ---------------------------------------------------------------------------
# Setup
# ---------------------------------------------------------------------------

app = FastAPI(title="AI Data Marketplace", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY", ""))

DATA_FILE = Path(__file__).parent / "data" / "datasets.json"
EMBED_MODEL = "text-embedding-3-small"
CHAT_MODEL = "gpt-4o-mini"

# In-memory store: list of dataset dicts, each with an optional "_embedding" key
_catalog: list[dict] = []
_embeddings_ready = False


# ---------------------------------------------------------------------------
# Startup: load catalog and pre-compute embeddings
# ---------------------------------------------------------------------------

@app.on_event("startup")
async def load_and_embed():
    global _catalog, _embeddings_ready

    with open(DATA_FILE) as f:
        _catalog = json.load(f)

    if not client.api_key:
        print("⚠  No OPENAI_API_KEY — semantic search disabled; keyword search still works.")
        return

    texts = [f"{d['name']}. {d['description']}" for d in _catalog]
    try:
        resp = client.embeddings.create(model=EMBED_MODEL, input=texts)
        for dataset, emb_obj in zip(_catalog, resp.data):
            dataset["_embedding"] = emb_obj.embedding
        _embeddings_ready = True
        print(f"✓ Embeddings computed for {len(_catalog)} datasets.")
    except Exception as exc:
        print(f"⚠  Embedding pre-computation failed: {exc}")


# ---------------------------------------------------------------------------
# Helper utilities
# ---------------------------------------------------------------------------

def _cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    mag_a = math.sqrt(sum(x * x for x in a))
    mag_b = math.sqrt(sum(x * x for x in b))
    return dot / (mag_a * mag_b) if mag_a and mag_b else 0.0


def _safe_dataset(d: dict) -> dict:
    """Return dataset dict without the internal _embedding key."""
    return {k: v for k, v in d.items() if not k.startswith("_")}


def _keyword_match(d: dict, query: str) -> bool:
    q = query.lower()
    return (
        q in d["name"].lower()
        or q in d["description"].lower()
        or any(q in tag for tag in d["tags"])
    )


# ---------------------------------------------------------------------------
# Request / Response schemas
# ---------------------------------------------------------------------------

class SearchRequest(BaseModel):
    query: str
    top_k: int = 10
    category: Optional[str] = None
    max_price: Optional[float] = None


class SummaryRequest(BaseModel):
    use_case: str


# ---------------------------------------------------------------------------
# API endpoints
# ---------------------------------------------------------------------------

@app.get("/api/datasets")
def list_datasets(
    category: Optional[str] = Query(None),
    max_price: Optional[float] = Query(None),
    sort_by: str = Query("rating", pattern="^(rating|price_per_month|downloads|last_updated)$"),
    order: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
):
    results = [_safe_dataset(d) for d in _catalog]

    if category:
        results = [d for d in results if d["category"].lower() == category.lower()]
    if max_price is not None:
        results = [d for d in results if d["price_per_month"] <= max_price]

    reverse = order == "desc"
    results.sort(key=lambda d: d.get(sort_by, 0), reverse=reverse)

    total = len(results)
    start = (page - 1) * page_size
    paginated = results[start : start + page_size]

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "datasets": paginated,
    }


@app.get("/api/datasets/{dataset_id}")
def get_dataset(dataset_id: str):
    for d in _catalog:
        if d["id"] == dataset_id:
            return _safe_dataset(d)
    raise HTTPException(status_code=404, detail="Dataset not found")


@app.get("/api/categories")
def list_categories():
    from collections import Counter
    counts = Counter(d["category"] for d in _catalog)
    return [{"name": cat, "count": n} for cat, n in sorted(counts.items())]


@app.post("/api/search")
def semantic_search(body: SearchRequest):
    """
    AI-powered semantic search using text embeddings.
    Falls back to keyword search when embeddings are unavailable.
    """
    candidates = _catalog
    if body.category:
        candidates = [d for d in candidates if d["category"].lower() == body.category.lower()]
    if body.max_price is not None:
        candidates = [d for d in candidates if d["price_per_month"] <= body.max_price]

    if _embeddings_ready and client.api_key:
        resp = client.embeddings.create(model=EMBED_MODEL, input=[body.query])
        q_emb = resp.data[0].embedding
        scored = [
            (_cosine_similarity(q_emb, d["_embedding"]), d)
            for d in candidates
            if "_embedding" in d
        ]
        scored.sort(key=lambda x: x[0], reverse=True)
        results = [
            {**_safe_dataset(d), "score": round(score, 4)}
            for score, d in scored[: body.top_k]
        ]
    else:
        # Keyword fallback
        matched = [d for d in candidates if _keyword_match(d, body.query)]
        results = [_safe_dataset(d) for d in matched[: body.top_k]]

    return {"query": body.query, "results": results, "semantic": _embeddings_ready}


@app.post("/api/datasets/{dataset_id}/summary")
def generate_summary(dataset_id: str, body: SummaryRequest):
    """
    Generate a tailored AI summary explaining how a dataset fits a given use case.
    """
    dataset = next((d for d in _catalog if d["id"] == dataset_id), None)
    if dataset is None:
        raise HTTPException(status_code=404, detail="Dataset not found")

    if not client.api_key:
        raise HTTPException(status_code=503, detail="OpenAI API key not configured")

    prompt = (
        f"You are a data consultant. A customer wants to use this dataset for: {body.use_case}\n\n"
        f"Dataset: {dataset['name']}\n"
        f"Description: {dataset['description']}\n"
        f"Category: {dataset['category']}\n"
        f"Tags: {', '.join(dataset['tags'])}\n"
        f"Size: {dataset['size_gb']} GB | Format: {', '.join(dataset['format'])}\n"
        f"Records: {dataset['records']:,}\n\n"
        "Write a concise 3-paragraph analysis:\n"
        "1. Why this dataset is well-suited for the use case\n"
        "2. Key data fields or features to leverage\n"
        "3. Potential limitations or preprocessing steps to be aware of\n"
        "Keep it practical and specific."
    )

    response = client.chat.completions.create(
        model=CHAT_MODEL,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=400,
    )
    return {"summary": response.choices[0].message.content, "dataset_id": dataset_id}


@app.post("/api/recommend")
def recommend(body: SearchRequest):
    """
    Given a project description, recommend the top datasets and explain why.
    """
    if not client.api_key:
        raise HTTPException(status_code=503, detail="OpenAI API key not configured")

    # First get semantic matches
    search_result = semantic_search(body)
    top_datasets = search_result["results"][:5]

    catalog_summary = "\n".join(
        f"- [{d['id']}] {d['name']} ({d['category']}): {d['description'][:120]}..."
        for d in top_datasets
    )

    prompt = (
        f"A user is building: {body.query}\n\n"
        f"Top candidate datasets:\n{catalog_summary}\n\n"
        "Recommend the best 1–3 datasets and explain in 2-3 sentences each why they fit the project. "
        "Be specific about which dataset features make them valuable."
    )

    resp = client.chat.completions.create(
        model=CHAT_MODEL,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=500,
    )
    return {
        "project": body.query,
        "recommendation": resp.choices[0].message.content,
        "candidate_datasets": top_datasets,
    }


# ---------------------------------------------------------------------------
# Serve the static frontend
# ---------------------------------------------------------------------------

STATIC_DIR = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/")
def root():
    return FileResponse(str(STATIC_DIR / "index.html"))
