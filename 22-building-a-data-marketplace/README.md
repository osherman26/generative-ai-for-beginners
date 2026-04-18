# Lesson 22 — Building an AI-Powered Data Marketplace

In this lesson you will build a **full-stack data marketplace** where buyers can discover premium datasets using **AI semantic search**, get **GPT-powered use-case analysis**, and receive **intelligent dataset recommendations**.

## What you will learn

- Generate and store **text embeddings** for a product catalog
- Implement **cosine similarity** ranking for semantic search
- Use **GPT-4o-mini** to produce tailored dataset summaries and recommendations
- Build a **FastAPI** REST API that serves an AI-powered search endpoint
- Wire everything to a **dark-mode browser UI** without any JS framework

## Architecture

```
Browser (HTML/CSS/JS)
        │
        ▼
FastAPI app.py
  ├─ GET  /api/datasets          ← browse & filter
  ├─ GET  /api/datasets/{id}     ← dataset detail
  ├─ GET  /api/categories        ← sidebar counts
  ├─ POST /api/search            ← semantic search (embeddings)
  ├─ POST /api/datasets/{id}/summary  ← AI use-case analysis
  └─ POST /api/recommend         ← AI best-match recommendation
        │
        ▼
OpenAI API
  ├─ text-embedding-3-small   (semantic search)
  └─ gpt-4o-mini              (summaries & recommendations)
```

## Quick start

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Set your OpenAI key
export OPENAI_API_KEY=sk-...

# 3. Run the server
uvicorn app:app --reload

# 4. Open in your browser
open http://localhost:8000
```

> **No API key?** The app falls back to keyword search automatically — all browse/filter features still work.

## Project structure

```
22-building-a-data-marketplace/
├── app.py                  # FastAPI backend
├── requirements.txt
├── data/
│   └── datasets.json       # 20 mock datasets across 10 categories
├── static/
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── marketplace.ipynb       # Step-by-step notebook walkthrough
```

## Key concepts

| Concept | File | Lines |
|---------|------|-------|
| Embedding generation | `app.py` | `load_and_embed()` |
| Cosine similarity | `app.py` | `_cosine_similarity()` |
| Semantic search endpoint | `app.py` | `semantic_search()` |
| GPT use-case analysis | `app.py` | `generate_summary()` |
| AI recommendation | `app.py` | `recommend()` |
| Keyword fallback | `app.py` | `_keyword_match()` |

## Extending the project

| Extension | How |
|-----------|-----|
| Persist embeddings | Store vectors in **pgvector** or **Pinecone** instead of RAM |
| Add datasets | Append entries to `data/datasets.json` — embeddings are computed at startup |
| User accounts | Add OAuth + a `purchases` table |
| Dataset previews | Stream a sample from S3/Azure Blob on the `/preview` endpoint |
| Automated tagging | Use GPT-4o to classify & tag new uploads |
| Agentic negotiation | Build an agent that negotiates bulk licensing terms |

## Assignment

1. Add a new dataset category of your choice (sports, legal, etc.) with at least 3 entries.
2. Extend the `/api/search` endpoint to support filtering by `min_rating`.
3. Implement a `/api/datasets/{id}/similar` endpoint that returns the top-3 most similar datasets using embedding similarity.
