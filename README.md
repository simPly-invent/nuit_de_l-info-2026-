# RAG

## Installation

Install dependencies:

```bash
uv sync
```

## Indexation

Place `.md` and `.txt` files in `data/raw/`, then run:

```bash
uv run python -m src index
```

This creates both indexes under `data/processed/`:
- `BM25_index/` for lexical retrieval
- `vector_index.npz` for dense multilingual retrieval

The first indexation downloads `intfloat/multilingual-e5-small` from Hugging Face.
Search uses the same model; its weights are cached locally after the first download.

## Search

For an english query:

```bash
uv run python -m src answer_english "your query"
```

For a french query:

```bash
uv run python -m src answer_french "your query"
```

Re-run the index command whenever the source corpus changes.
