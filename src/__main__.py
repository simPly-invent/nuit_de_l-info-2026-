from .indexing import Indexing
from .searching import Searcher
from .answering import Answer
from translate import Translator
import fire


class CLI:

    def index(self, max_chunk_size: int = 2000) -> None:
        indexing = Indexing(max_chunk_size)
        indexing.index_corpus("data/raw")

    def answer_english(self, query: str) -> str:
        translator_en = Translator(from_lang="autodetect", to_lang="en")
        query = query.lower()
        query = translator_en.translate(query)
        sources = Searcher.search(query, 5)
        answer = Answer.answer(query, sources)
        return answer

    def answer_french(self, query: str) -> str:
        translator_en = Translator(from_lang="autodetect", to_lang="en")
        query = query.lower()
        en_query = translator_en.translate(query)
        sources = Searcher.search(en_query, 5)
        answer = Answer.answer(en_query, sources)
        translator_fr = Translator(to_lang="fr")
        answer_fr = translator_fr.translate(answer)
        return answer_fr


def main() -> str | None:
    try:
        fire.Fire(CLI)
    except BaseException:
        return "..."


main()
