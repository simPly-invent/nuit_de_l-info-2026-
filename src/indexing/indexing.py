from pathlib import Path
import bm25s
import numpy as np
from langchain_text_splitters import RecursiveCharacterTextSplitter
from sentence_transformers import SentenceTransformer


class IndexingError(Exception):
    def __init__(self, msg: str) -> None:
        super().__init__(msg)
        self.msg = msg

    def __str__(self) -> str:
        return f"Error: {self.msg}"


class Indexing:

    EMBEDDING_MODEL = "intfloat/multilingual-e5-small"

    def __init__(self, max_chunk_size: int) -> None:
        self.max_chunk_size = int(max_chunk_size)
        if self.max_chunk_size <= 0 or self.max_chunk_size > 2000:
            raise IndexingError("max chunk size must be > 0 and < 2000")
        self.chunks: list[str] = []

    def index_corpus(self, corpus_path: str) -> None:
        corpus = Path(corpus_path)
        if not corpus.exists():
            raise IndexingError("corpus path 'data/raw' not found")
        files = [
            path for path in corpus.rglob("*")
            if path.is_file() and path.suffix in {".md", ".txt"}
        ]
        if not files:
            raise IndexingError(
                "no '.md' or '.txt' files found in 'data/raw'"
            )
        self.chunk_files(files)
        self.create_index()

    def chunk_files(self, files: list[Path]) -> None:
        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=self.max_chunk_size,
            chunk_overlap=100,
            strip_whitespace=False,
        )
        for file in files:
            self.chunk_text(file, text_splitter)

    def chunk_text(
        self,
        file: Path,
        splitter: RecursiveCharacterTextSplitter,
    ) -> None:
        file_content = file.read_text(encoding="utf-8")
        if len(file_content) > self.max_chunk_size:
            self.chunks.extend(splitter.split_text(file_content))
        else:
            self.chunks.append(file_content)

    def create_index(self) -> None:
        if not self.chunks:
            raise IndexingError("the corpus contains no text to index")
        processed_dir = Path("data/processed")
        processed_dir.mkdir(parents=True, exist_ok=True)
        retriever = bm25s.BM25(method="robertson")
        standardized = [chunk.lower() for chunk in self.chunks]
        tokenized_text = bm25s.tokenize(standardized)
        retriever.index(tokenized_text)
        retriever.save(
            str(processed_dir / "BM25_index"),
            corpus=self.chunks,
        )
        model = SentenceTransformer(self.EMBEDDING_MODEL)
        passages = [f"passage: {chunk}" for chunk in self.chunks]
        embeddings = model.encode(
            passages,
            batch_size=32,
            convert_to_numpy=True,
            normalize_embeddings=True,
        )
        np.savez_compressed(
            processed_dir / "vector_index.npz",
            chunks=np.asarray(self.chunks, dtype=str),
            embeddings=np.asarray(embeddings, dtype=np.float32),
        )
