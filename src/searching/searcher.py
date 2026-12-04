from functools import lru_cache
from pathlib import Path
import bm25s
import numpy as np
from sentence_transformers import SentenceTransformer


class Searcher:
    EMBEDDING_MODEL = "intfloat/multilingual-e5-small"
    BM25_INDEX_PATH = "data/processed/BM25_index"
    VECTOR_INDEX_PATH = Path("data/processed/vector_index.npz")
    RRF_K = 60

    @staticmethod
    @lru_cache(maxsize=1)
    def _embedding_model() -> SentenceTransformer:
        return SentenceTransformer(Searcher.EMBEDDING_MODEL)

    @staticmethod
    def _rrf(
        ranked_lists: list[list[str]],
        limit: int,
    ) -> list[str]:
        scores: dict[str, float] = {}

        for ranked_docs in ranked_lists:
            seen_in_list: set[str] = set()

            for rank, doc in enumerate(ranked_docs, start=1):
                if doc in seen_in_list:
                    continue

                seen_in_list.add(doc)

                scores[doc] = scores.get(doc, 0.0) + (
                    1.0 / (Searcher.RRF_K + rank)
                )

        return sorted(
            scores,
            key=lambda doc: scores[doc],
            reverse=True,
        )[:limit]

    @staticmethod
    def search(query: str, k: int) -> list[str]:
        if not query or not query.strip():
            raise ValueError("query must not be empty")
        if k <= 0:
            raise ValueError("k must be greater than zero")
        if not Searcher.VECTOR_INDEX_PATH.exists():
            raise FileNotFoundError(
                "Vector index not found. Run `uv run python -m src index` "
                "to rebuild both the BM25 and vector indexes."
            )
        bm25_retriever = bm25s.BM25.load(
            Searcher.BM25_INDEX_PATH,
            load_corpus=True,
        )
        query_tokens = bm25s.tokenize(query.lower())
        bm25_results, _ = bm25_retriever.retrieve(
            query_tokens,
            k=k,
        )
        bm25_docs = [str(doc) for doc in bm25_results[0] if str(doc).strip()]
        vector_data = np.load(Searcher.VECTOR_INDEX_PATH)
        chunks = vector_data["chunks"].astype(str)
        embeddings = vector_data["embeddings"].astype(np.float32)
        model = Searcher._embedding_model()
        query_embedding = model.encode(
            [f"query: {query}"],
            convert_to_numpy=True,
            normalize_embeddings=True,
        )[0].astype(np.float32)
        similarities = embeddings @ query_embedding
        vector_k = min(k, len(similarities))
        vector_indices = np.argsort(similarities)[::-1][:vector_k]
        vector_docs = [str(chunks[i]) for i in vector_indices]
        return Searcher._rrf([bm25_docs, vector_docs], k)
